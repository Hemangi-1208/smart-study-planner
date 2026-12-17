"""Timetable generator tests. They call the scheduler with a fixed 'now' so results don't
depend on the day or time the tests run."""

import datetime as dt

from sqlalchemy import select

from app.database import SessionLocal
from app.models import Commitment, StudySession, Subject, Task, Topic, User
from app.services.scheduler import generate_timetable

# A Monday at 07:00
NOW = dt.datetime(2026, 10, 5, 7, 0)
TODAY = NOW.date()
ALL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def setup_user(db, **prefs) -> User:
    user = User(
        full_name="S", email="s@example.com", hashed_password="x",
        availability={d: {"available": True, "startTime": "09:00", "endTime": "18:00"} for d in ALL_DAYS},
        preferred_study_hours=4, focus_duration=50, break_duration=10,
        high_energy_period="Morning (8 AM - 12 PM)", education_level="", timezone="",
    )
    for key, value in prefs.items():
        setattr(user, key, value)
    db.add(user)
    db.flush()
    return user


def add_subject(db, user, name="DBMS", exam_in=10, weightage=30) -> Subject:
    s = Subject(user_id=user.id, name=name, exam_date=TODAY + dt.timedelta(days=exam_in),
                weightage=weightage, target_score=80, color="#000")
    db.add(s)
    db.flush()
    return s


def add_topic(db, user, subject, hours=4.0, done=0, difficulty="Medium", name="T") -> Topic:
    t = Topic(user_id=user.id, subject_id=subject.id, name=name, difficulty=difficulty,
              estimated_hours=hours, completion_percentage=done)
    db.add(t)
    db.flush()
    return t


def sessions(db, user) -> list[StudySession]:
    return list(db.scalars(select(StudySession).where(StudySession.user_id == user.id)
                           .order_by(StudySession.date, StudySession.start_time)))


def overlaps(s: StudySession, start: str, end: str) -> bool:
    a, b = dt.time.fromisoformat(start), dt.time.fromisoformat(end)
    return s.start_time < b and a < s.end_time


def test_covers_remaining_topic_hours_before_exam():
    with SessionLocal() as db:
        user = setup_user(db)
        subject = add_subject(db, user, exam_in=10)
        topic = add_topic(db, user, subject, hours=5, done=40)  # 3h left -> 4 sessions of 50 min
        add_topic(db, user, subject, hours=2, done=100, name="Done")

        generate_timetable(db, user, NOW)
        result = sessions(db, user)

        study = [s for s in result if s.type in ("Learning", "Practice")]
        assert len(study) == 4
        assert all(s.topic_id == topic.id for s in study)
        assert all(TODAY <= s.date < subject.exam_date for s in result)
        assert all(s.start_time.minute == 0 for s in result)  # on the hour (weekly grid)
        assert all((dt.datetime.combine(TODAY, s.end_time) - dt.datetime.combine(TODAY, s.start_time)).seconds == 50 * 60
                   for s in result)
        revision = [s for s in result if s.type == "Revision"]
        assert revision and all(s.date >= subject.exam_date - dt.timedelta(days=3) for s in revision)


def test_respects_availability_commitments_and_daily_limit():
    with SessionLocal() as db:
        availability = {d: {"available": True, "startTime": "09:00", "endTime": "13:00"} for d in ALL_DAYS}
        availability["Tuesday"]["available"] = False
        user = setup_user(db, availability=availability, preferred_study_hours=2)
        db.add(Commitment(user_id=user.id, type="Class", title="Lecture", day="Monday",
                          start_time=dt.time(9, 0), end_time=dt.time(10, 0)))
        subject = add_subject(db, user, exam_in=12)
        add_topic(db, user, subject, hours=40)  # far more work than fits

        generate_timetable(db, user, NOW)
        result = sessions(db, user)

        assert result
        for s in result:
            assert dt.time(9) <= s.start_time and s.end_time <= dt.time(13)
            assert s.date.strftime("%A") != "Tuesday"
            if s.date.strftime("%A") == "Monday":
                assert not overlaps(s, "09:00", "10:00")
        per_day = {}
        for s in result:
            per_day[s.date] = per_day.get(s.date, 0) + 1
        assert max(per_day.values()) <= 2  # 2 preferred hours / (50 + 10 min)


def test_overnight_commitment_blocks_next_morning():
    with SessionLocal() as db:
        availability = {d: {"available": True, "startTime": "06:00", "endTime": "12:00"} for d in ALL_DAYS}
        user = setup_user(db, availability=availability, preferred_study_hours=6)
        for day in ALL_DAYS:
            db.add(Commitment(user_id=user.id, type="Sleep", title="Sleep", day=day,
                              start_time=dt.time(23, 0), end_time=dt.time(8, 0)))
        subject = add_subject(db, user)
        add_topic(db, user, subject, hours=30)

        generate_timetable(db, user, NOW.replace(hour=5))
        assert all(s.start_time >= dt.time(8) for s in sessions(db, user))


def test_regenerating_keeps_completed_locked_and_past_sessions():
    with SessionLocal() as db:
        user = setup_user(db)
        subject = add_subject(db, user)
        topic = add_topic(db, user, subject, hours=10)
        keep = [
            StudySession(user_id=user.id, subject_id=subject.id, topic_id=topic.id, date=TODAY + dt.timedelta(days=1),
                         start_time=dt.time(9), end_time=dt.time(9, 50), type="Learning", status="Upcoming",
                         priority="High", locked=True),
            StudySession(user_id=user.id, subject_id=subject.id, topic_id=topic.id, date=TODAY - dt.timedelta(days=1),
                         start_time=dt.time(9), end_time=dt.time(9, 50), type="Learning", status="Completed",
                         priority="High", locked=False),
        ]
        db.add_all(keep)
        db.flush()
        keep_ids = {s.id for s in keep}

        generate_timetable(db, user, NOW)
        first_run = {s.id for s in sessions(db, user)}
        generate_timetable(db, user, NOW)
        second_run = sessions(db, user)

        assert keep_ids <= first_run
        assert keep_ids <= {s.id for s in second_run}
        # nothing else may be placed on top of the locked session
        locked_day = [s for s in second_run if s.date == keep[0].date and s.id != keep[0].id]
        assert all(not overlaps(s, "09:00", "09:50") for s in locked_day)
        # regenerating replaces rather than piling up sessions
        assert len(second_run) == len(first_run)


def test_tasks_scheduled_before_due_date_and_today_skips_past_hours():
    with SessionLocal() as db:
        user = setup_user(db)
        subject = add_subject(db, user, exam_in=30)
        db.add(Task(user_id=user.id, subject_id=subject.id, title="Report", due_date=TODAY + dt.timedelta(days=2),
                    estimated_hours=2, priority="High", status="Pending"))
        db.flush()

        now = NOW.replace(hour=11, minute=15)
        generate_timetable(db, user, now)
        assignment = [s for s in sessions(db, user) if s.type == "Assignment"]

        assert len(assignment) == 3  # 2h / 50 min
        assert all(s.date <= TODAY + dt.timedelta(days=2) for s in assignment)
        assert all(s.priority == "Urgent" for s in assignment)
        assert all(s.date > TODAY or s.start_time > now.time() for s in assignment)


def test_hard_topics_go_in_high_energy_period():
    with SessionLocal() as db:
        user = setup_user(db, high_energy_period="Afternoon (12 PM - 4 PM)", preferred_study_hours=2)
        subject = add_subject(db, user, exam_in=20)
        hard = add_topic(db, user, subject, hours=1, difficulty="Hard", name="Hard")
        add_topic(db, user, subject, hours=1, difficulty="Easy", name="Easy")

        generate_timetable(db, user, NOW)
        first_day = [s for s in sessions(db, user) if s.date == TODAY]
        hard_session = next(s for s in first_day if s.topic_id == hard.id)
        assert 12 <= hard_session.start_time.hour < 16
