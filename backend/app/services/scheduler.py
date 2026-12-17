"""Study timetable generator.

How it works:
1. Work out what still needs studying:
   - each unfinished topic needs enough sessions to cover its remaining hours
     (estimated hours x (100 - completion%)), before its subject's exam;
   - each subject gets a few revision sessions in the 3 days before its exam;
   - each unfinished task needs sessions to cover its estimated hours, before its due date;
   - sessions missed or postponed in the last week get one catch-up session each.
2. Find free one-hour slots for each of the next 14 days: inside the student's available
   hours for that weekday, not overlapping commitments (classes, meals, sleep, ...) or
   sessions that are kept, and not in the past.
3. Fill each day, up to the student's preferred study hours, with the most pressing work:
   the closer the deadline and the more sessions still needed, the higher the score; exam
   weightage and topic difficulty break ties. Harder work is put in the student's
   high-energy period.

Regenerating replaces upcoming, unlocked sessions. Completed, missed, postponed and locked
sessions are never touched.
"""

import datetime as dt
import math
from collections import Counter
from dataclasses import dataclass, field

from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.models import Commitment, StudySession, Subject, Task, Topic, User
from app.models.user import DAYS

HORIZON_DAYS = 14
REVISION_WINDOW_DAYS = 3
DIFFICULTY_RANK = {"Easy": 1, "Medium": 2, "Hard": 3}
HIGH_ENERGY_HOURS = {
    "morning": range(8, 12),
    "afternoon": range(12, 16),
    "evening": range(16, 20),
    "night": range(20, 24),
}


@dataclass(eq=False)
class WorkItem:
    subject: Subject
    type: str  # Learning (becomes Practice as the topic progresses) | Revision | Assignment | Catch-up
    sessions_left: int
    deadline: dt.date  # last day a session may be placed
    earliest: dt.date
    topics: list[Topic] = field(default_factory=list)  # Revision rotates through several topics
    start_completion: int = 0
    total_sessions: int = 0
    placed: int = 0

    @property
    def difficulty(self) -> int:
        return max((DIFFICULTY_RANK.get(t.difficulty, 2) for t in self.topics), default=2)

    def next_topic(self) -> Topic | None:
        return self.topics[self.placed % len(self.topics)] if self.topics else None

    def session_type(self) -> str:
        if self.type != "Learning":
            return self.type
        # Learn first, then practise once the topic is mostly covered
        done_share = self.placed / self.total_sessions if self.total_sessions else 1
        projected = self.start_completion + (100 - self.start_completion) * done_share
        return "Learning" if projected < 60 else "Practice"

    def score(self, day: dt.date) -> float:
        days_left = (self.deadline - day).days + 1
        pressure = self.sessions_left / max(days_left, 1)
        bonus = 3 if self.type in ("Assignment", "Catch-up") else 0
        return pressure * 10 + self.subject.weightage / 10 + self.difficulty + bonus


def priority_for(days_left: int) -> str:
    if days_left <= 3:
        return "Urgent"
    if days_left <= 7:
        return "High"
    if days_left <= 14:
        return "Medium"
    return "Low"


def _minutes(t: dt.time) -> int:
    return t.hour * 60 + t.minute


def _parse_hhmm(value: str) -> int:
    h, m = value.split(":")
    return int(h) * 60 + int(m)


def _blocked_intervals(day: dt.date, commitments: list[Commitment]) -> list[tuple[int, int]]:
    """Minutes of the day taken by weekly commitments (handles ones that cross midnight)."""
    name = DAYS[day.weekday()]
    yesterday = DAYS[(day.weekday() - 1) % 7]
    blocked = []
    for c in commitments:
        start, end = _minutes(c.start_time), _minutes(c.end_time)
        if c.day == name:
            blocked.append((start, end) if end > start else (start, 24 * 60))
        if c.day == yesterday and end <= start:  # e.g. sleep 22:30 -> 06:30
            blocked.append((0, end))
    return blocked


def _free_slots(
    user: User, day: dt.date, commitments: list[Commitment], kept: list[StudySession],
    now: dt.datetime, length: int,
) -> list[int]:
    """Start hours of free one-hour slots on this day."""
    avail = (user.availability or {}).get(DAYS[day.weekday()])
    if not avail or not avail.get("available"):
        return []
    window_start, window_end = _parse_hhmm(avail["startTime"]), _parse_hhmm(avail["endTime"])

    blocked = _blocked_intervals(day, commitments)
    blocked += [(_minutes(s.start_time), _minutes(s.end_time)) for s in kept if s.date == day]

    slots = []
    for hour in range(24):
        start, end = hour * 60, hour * 60 + length
        if start < window_start or end > window_end:
            continue
        if day == now.date() and start <= now.hour * 60 + now.minute:
            continue
        if any(start < b_end and b_start < end for b_start, b_end in blocked):
            continue
        slots.append(hour)
    return slots


def _build_work(
    db: Session, user: User, today: dt.date, length: int, kept: list[StudySession],
) -> list[WorkItem]:
    subjects = {
        s.id: s
        for s in db.scalars(select(Subject).where(Subject.user_id == user.id, Subject.exam_date > today))
    }
    topics = list(db.scalars(select(Topic).where(Topic.user_id == user.id, Topic.subject_id.in_(subjects))))
    # Upcoming sessions we keep (locked ones) already cover some of the work
    already_planned = Counter(s.topic_id for s in kept if s.status == "Upcoming" and s.date >= today)

    work: list[WorkItem] = []
    for topic in topics:
        if topic.completion_percentage >= 100:
            continue
        subject = subjects[topic.subject_id]
        remaining_hours = topic.estimated_hours * (100 - topic.completion_percentage) / 100
        needed = math.ceil(remaining_hours * 60 / length) - already_planned[topic.id]
        if needed > 0:
            work.append(WorkItem(
                subject=subject, type="Learning", sessions_left=needed, total_sessions=needed,
                deadline=subject.exam_date - dt.timedelta(days=1), earliest=today,
                topics=[topic], start_completion=topic.completion_percentage,
            ))

    for subject in subjects.values():
        subject_topics = sorted(
            (t for t in topics if t.subject_id == subject.id),
            key=lambda t: (-DIFFICULTY_RANK.get(t.difficulty, 2), t.completion_percentage),
        )
        if subject_topics:
            count = min(3, max(1, len(subject_topics) // 2))
            work.append(WorkItem(
                subject=subject, type="Revision", sessions_left=count, total_sessions=count,
                deadline=subject.exam_date - dt.timedelta(days=1),
                earliest=max(today, subject.exam_date - dt.timedelta(days=REVISION_WINDOW_DAYS)),
                topics=subject_topics,
            ))

    tasks = db.scalars(select(Task).where(
        Task.user_id == user.id, Task.status != "Completed", Task.due_date >= today,
        Task.subject_id.in_(subjects),
    ))
    for task in tasks:
        needed = math.ceil(task.estimated_hours * 60 / length)
        work.append(WorkItem(
            subject=subjects[task.subject_id], type="Assignment", sessions_left=needed,
            total_sessions=needed, deadline=task.due_date, earliest=today,
        ))

    # One catch-up per topic that had a missed/postponed session in the last week
    missed = db.scalars(select(StudySession).where(
        StudySession.user_id == user.id,
        StudySession.status.in_(["Missed", "Postponed"]),
        StudySession.date >= today - dt.timedelta(days=7),
        StudySession.date <= today,
        StudySession.topic_id.is_not(None),
    ))
    topics_by_id = {t.id: t for t in topics}
    seen: set[int] = set()
    for s in missed:
        topic = topics_by_id.get(s.topic_id)
        if topic is None or topic.id in seen or topic.completion_percentage >= 100:
            continue
        seen.add(topic.id)
        subject = subjects[topic.subject_id]
        work.append(WorkItem(
            subject=subject, type="Catch-up", sessions_left=1, total_sessions=1,
            deadline=min(subject.exam_date - dt.timedelta(days=1), today + dt.timedelta(days=7)),
            earliest=today, topics=[topic],
        ))

    return [w for w in work if w.deadline >= today]


def _pick_for_day(work: list[WorkItem], day: dt.date, count: int) -> list[WorkItem]:
    """Choose the day's work, spreading it across topics and subjects where possible."""
    candidates = [w for w in work if w.sessions_left > 0 and w.earliest <= day <= w.deadline]
    chosen: list[WorkItem] = []
    per_subject: Counter[int] = Counter()
    for _ in range(count):
        remaining = [w for w in candidates if w.sessions_left > chosen.count(w)]
        if not remaining:
            break
        # Prefer: item not yet chosen today, then subject with < 2 sessions today, then anything
        for rule in (
            lambda w: w not in chosen and per_subject[w.subject.id] < 2,
            lambda w: w not in chosen,
            lambda w: True,
        ):
            pool = [w for w in remaining if rule(w)]
            if pool:
                break
        best = max(pool, key=lambda w: w.score(day))
        chosen.append(best)
        per_subject[best.subject.id] += 1
    return chosen


@dataclass
class GenerateResult:
    created: int
    message: str  # what happened, in words the student understands


def _explain_nothing_created(db: Session, user: User, today: dt.date, work: list[WorkItem]) -> str:
    """Why the generator couldn't place any session, so the student knows what to fix."""
    has_upcoming_exam = db.scalar(
        select(Subject.id).where(Subject.user_id == user.id, Subject.exam_date > today).limit(1)
    )
    if not has_upcoming_exam:
        return "Add a subject with an upcoming exam date first."
    if not work:
        return "Nothing left to study: add topics to your subjects (or tasks), or lower a topic's completion below 100%."
    horizon_end = today + dt.timedelta(days=HORIZON_DAYS - 1)
    if all(w.earliest > horizon_end for w in work):
        return "Nothing needs to be scheduled in the next 14 days yet."
    if not any((user.availability or {}).get(day, {}).get("available") for day in DAYS):
        return "You are not available on any day. Turn on some days under Profile → Weekly Availability."
    return ("No free time found in the next 14 days. Check your weekly availability, "
            "preferred study hours and commitments in Profile.")


def generate_timetable(db: Session, user: User, now: dt.datetime | None = None) -> GenerateResult:
    """Regenerate the next two weeks of sessions."""
    now = now or dt.datetime.now()
    today = now.date()
    length = min(user.focus_duration, 60)

    # Drop upcoming, unlocked sessions that haven't started yet; everything else is kept
    db.execute(delete(StudySession).where(
        StudySession.user_id == user.id,
        StudySession.status == "Upcoming",
        StudySession.locked.is_(False),
        or_(StudySession.date > today, (StudySession.date == today) & (StudySession.start_time > now.time())),
    ))
    kept = list(db.scalars(select(StudySession).where(
        StudySession.user_id == user.id,
        StudySession.date >= today,
        StudySession.status.in_(["Upcoming", "Completed"]),
    )))
    commitments = list(db.scalars(select(Commitment).where(Commitment.user_id == user.id)))
    work = _build_work(db, user, today, length, kept)

    per_day_limit = max(1, round(user.preferred_study_hours * 60 / (length + user.break_duration)))
    period = user.high_energy_period.lower()
    energy_hours = next((hours for key, hours in HIGH_ENERGY_HOURS.items() if key in period), range(0))

    created = 0
    for offset in range(HORIZON_DAYS):
        day = today + dt.timedelta(days=offset)
        slots = _free_slots(user, day, commitments, kept, now, length)
        already_today = sum(1 for s in kept if s.date == day)
        picks = _pick_for_day(work, day, min(len(slots), per_day_limit - already_today))
        if not picks:
            continue

        # Hardest work goes into the high-energy hours; then keep the day in time order
        slots_by_energy = sorted(slots, key=lambda h: (h not in energy_hours, h))[: len(picks)]
        picks_by_difficulty = sorted(picks, key=lambda w: -w.difficulty)
        for hour, item in sorted(zip(slots_by_energy, picks_by_difficulty), key=lambda p: p[0]):
            topic = item.next_topic()
            start = dt.time(hour, 0)
            end = (dt.datetime.combine(day, start) + dt.timedelta(minutes=length)).time()
            db.add(StudySession(
                user_id=user.id, subject_id=item.subject.id, topic_id=topic.id if topic else None,
                date=day, start_time=start, end_time=end, type=item.session_type(),
                status="Upcoming", priority=priority_for((item.deadline - day).days + 1), locked=False,
            ))
            item.sessions_left -= 1
            item.placed += 1
            created += 1

    db.commit()
    if created == 0:
        return GenerateResult(0, _explain_nothing_created(db, user, today, work))
    return GenerateResult(created, f"Planned {created} study session{'s' if created != 1 else ''} for the next 14 days.")
