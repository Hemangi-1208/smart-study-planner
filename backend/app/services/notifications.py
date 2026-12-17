"""Creates notifications from the student's data.

Called whenever notifications are listed. Each notification has a key describing what it is
about (e.g. "exam:12:2026-10-20"), so the same one is never created twice. Deleting only
hides a notification (Notification.deleted), so it isn't recreated on the next sync.
"""

import datetime as dt

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import Notification, StudySession, Subject, Task, Topic, User


def _fmt_time(t: dt.time) -> str:
    return t.strftime("%I:%M %p").lstrip("0")


def sync_notifications(db: Session, user: User, now: dt.datetime | None = None) -> None:
    now = now or dt.datetime.now().astimezone()
    today = now.date()
    new: list[dict] = []

    def add(key: str, type_: str, title: str, message: str) -> None:
        new.append({"user_id": user.id, "key": key, "type": type_, "title": title, "message": message, "time": now})

    subjects = {s.id: s for s in db.scalars(select(Subject).where(Subject.user_id == user.id))}
    topics = {t.id: t for t in db.scalars(select(Topic).where(Topic.user_id == user.id))}

    # Morning plan + reminders for sessions starting within the hour
    todays = sorted(
        db.scalars(select(StudySession).where(StudySession.user_id == user.id, StudySession.date == today)),
        key=lambda s: s.start_time,
    )
    upcoming = [s for s in todays if s.status == "Upcoming"]
    if upcoming:
        first = upcoming[0]
        add(
            f"morning:{today}", "morning", "Good Morning! Here's Your Study Plan",
            f"You have {len(todays)} study session{'s' if len(todays) != 1 else ''} planned today. "
            f"Your first upcoming session is at {_fmt_time(first.start_time)} with {subjects[first.subject_id].name}.",
        )
    now_minutes = now.hour * 60 + now.minute
    for s in upcoming:
        starts_in = s.start_time.hour * 60 + s.start_time.minute - now_minutes
        if 0 <= starts_in <= 60:
            topic = topics.get(s.topic_id)
            add(
                f"reminder:{s.id}", "reminder", "Study Session Starting Soon",
                f"Your {subjects[s.subject_id].name} session"
                f"{f' on {topic.name}' if topic else ''} starts in {starts_in} minutes.",
            )

    # Recently missed sessions
    missed = db.scalars(select(StudySession).where(
        StudySession.user_id == user.id, StudySession.status == "Missed",
        StudySession.date >= today - dt.timedelta(days=2),
    ))
    for s in missed:
        topic = topics.get(s.topic_id)
        add(
            f"missed:{s.id}", "missed", "Missed Study Session",
            f"You missed the {subjects[s.subject_id].name} session"
            f"{f' on {topic.name}' if topic else ''} on {s.date:%b %d}. "
            "Generate a new timetable to fit in a catch-up session.",
        )

    # Tasks due today or tomorrow
    tasks = db.scalars(select(Task).where(
        Task.user_id == user.id, Task.status != "Completed",
        Task.due_date >= today, Task.due_date <= today + dt.timedelta(days=1),
    ))
    for t in tasks:
        when = "today" if t.due_date == today else "tomorrow"
        add(
            f"task:{t.id}:{t.due_date}", "deadline", f"Assignment Due {when.capitalize()}",
            f"{t.title} for {subjects[t.subject_id].name} is due {when}. Current status: {t.status}.",
        )

    # Exams within a week
    for s in subjects.values():
        days = (s.exam_date - today).days
        if 0 <= days <= 7:
            remaining = sum(1 for t in topics.values() if t.subject_id == s.id and t.completion_percentage < 100)
            add(
                f"exam:{s.id}:{s.exam_date}", "deadline", "Upcoming Exam Alert",
                f"{s.name} exam is {'today' if days == 0 else f'in {days} day' + ('s' if days != 1 else '')}. "
                f"You have {remaining} topic{'s' if remaining != 1 else ''} remaining.",
            )

    # Weekly review for last week (Monday-Sunday)
    last_monday = today - dt.timedelta(days=today.weekday() + 7)
    last_week = list(db.scalars(select(StudySession).where(
        StudySession.user_id == user.id,
        StudySession.date >= last_monday, StudySession.date <= last_monday + dt.timedelta(days=6),
    )))
    if last_week:
        pct = round(sum(s.status == "Completed" for s in last_week) / len(last_week) * 100)
        add(
            f"review:{last_monday}", "review", "Weekly Review Available",
            f"Your weekly study review is ready. You completed {pct}% of your planned sessions last week.",
        )

    if new:
        db.execute(insert(Notification).values(new).on_conflict_do_nothing(constraint="uq_notifications_user_key"))
        db.commit()
