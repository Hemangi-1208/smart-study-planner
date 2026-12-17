"""Progress numbers that are calculated from the student's data instead of being stored."""

import datetime as dt
from collections import defaultdict
from collections.abc import Iterable

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import StudySession, Subject, Topic, User
from app.schemas.study import ExamOut, SubjectOut


def completion(topics: Iterable[Topic]) -> int:
    """Subject completion = topic completion weighted by each topic's estimated hours."""
    topics = list(topics)
    total_hours = sum(t.estimated_hours for t in topics)
    if total_hours == 0:
        return 0
    done = sum(t.estimated_hours * t.completion_percentage / 100 for t in topics)
    return round(done / total_hours * 100)


def _topics_by_subject(db: Session, user: User) -> dict[int, list[Topic]]:
    grouped: dict[int, list[Topic]] = defaultdict(list)
    for t in db.scalars(select(Topic).where(Topic.user_id == user.id)):
        grouped[t.subject_id].append(t)
    return grouped


def subject_out(subject: Subject, topics: list[Topic]) -> SubjectOut:
    return SubjectOut(
        id=subject.id, name=subject.name, exam_date=subject.exam_date, weightage=subject.weightage,
        target_score=subject.target_score, color=subject.color, completion_percentage=completion(topics),
    )


def list_subjects(db: Session, user: User) -> list[SubjectOut]:
    topics = _topics_by_subject(db, user)
    subjects = db.scalars(select(Subject).where(Subject.user_id == user.id).order_by(Subject.id))
    return [subject_out(s, topics[s.id]) for s in subjects]


def _session_progress(sessions: list[StudySession], session_type: str) -> int:
    """Share of this subject's sessions of one type that the student has completed."""
    of_type = [s for s in sessions if s.type == session_type]
    if not of_type:
        return 0
    return round(sum(s.status == "Completed" for s in of_type) / len(of_type) * 100)


def list_exams(db: Session, user: User, today: dt.date) -> list[ExamOut]:
    """Every subject has an exam date; exams that haven't happened yet are returned, soonest first."""
    topics = _topics_by_subject(db, user)
    sessions: dict[int, list[StudySession]] = defaultdict(list)
    for s in db.scalars(select(StudySession).where(StudySession.user_id == user.id)):
        sessions[s.subject_id].append(s)

    subjects = db.scalars(
        select(Subject)
        .where(Subject.user_id == user.id, Subject.exam_date >= today)
        .order_by(Subject.exam_date, Subject.id)
    )
    return [
        ExamOut(
            id=s.id,
            subject_id=s.id,
            name=f"{s.name} Exam",
            date=s.exam_date,
            completion_percentage=completion(topics[s.id]),
            remaining_topics=sum(t.completion_percentage < 100 for t in topics[s.id]),
            total_topics=len(topics[s.id]),
            revision_progress=_session_progress(sessions[s.id], "Revision"),
            practice_progress=_session_progress(sessions[s.id], "Practice"),
        )
        for s in subjects
    ]
