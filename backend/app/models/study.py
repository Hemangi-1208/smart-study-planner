"""Tables for the student's study data. Every row belongs to one user."""

import datetime as dt

from sqlalchemy import (
    Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text, Time, UniqueConstraint, func, JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def user_fk() -> Mapped[int]:
    return mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)


class Subject(Base):
    __tablename__ = "subjects"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = user_fk()
    name: Mapped[str] = mapped_column(String(200))
    exam_date: Mapped[dt.date] = mapped_column(Date)
    weightage: Mapped[int] = mapped_column(Integer)
    target_score: Mapped[int] = mapped_column(Integer)
    color: Mapped[str] = mapped_column(String(20))

    topics: Mapped[list["Topic"]] = relationship(back_populates="subject", passive_deletes=True)


class Topic(Base):
    __tablename__ = "topics"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = user_fk()
    subject_id: Mapped[int] = mapped_column(ForeignKey("subjects.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(200))
    difficulty: Mapped[str] = mapped_column(String(10))  # Easy | Medium | Hard
    estimated_hours: Mapped[float] = mapped_column(Float)
    completion_percentage: Mapped[int] = mapped_column(Integer, default=0)

    subject: Mapped[Subject] = relationship(back_populates="topics")


class Task(Base):
    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = user_fk()
    subject_id: Mapped[int] = mapped_column(ForeignKey("subjects.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    due_date: Mapped[dt.date] = mapped_column(Date)
    estimated_hours: Mapped[float] = mapped_column(Float)
    priority: Mapped[str] = mapped_column(String(10))  # Low | Medium | High | Urgent
    status: Mapped[str] = mapped_column(String(20))  # Pending | In Progress | Completed | Missed | Postponed


class StudySession(Base):
    __tablename__ = "study_sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = user_fk()
    subject_id: Mapped[int] = mapped_column(ForeignKey("subjects.id", ondelete="CASCADE"), index=True)
    topic_id: Mapped[int | None] = mapped_column(ForeignKey("topics.id", ondelete="SET NULL"))
    date: Mapped[dt.date] = mapped_column(Date, index=True)
    start_time: Mapped[dt.time] = mapped_column(Time)
    end_time: Mapped[dt.time] = mapped_column(Time)
    type: Mapped[str] = mapped_column(String(20))  # Learning | Practice | Revision | Assignment | Catch-up
    status: Mapped[str] = mapped_column(String(20), default="Upcoming")  # Upcoming | Completed | Missed | Postponed
    priority: Mapped[str] = mapped_column(String(10))
    locked: Mapped[bool] = mapped_column(Boolean, default=False)


class Commitment(Base):
    __tablename__ = "commitments"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = user_fk()
    type: Mapped[str] = mapped_column(String(20))  # Class | Work | Meal | Sleep | Exercise | Other
    title: Mapped[str] = mapped_column(String(200))
    day: Mapped[str] = mapped_column(String(10))  # Monday..Sunday
    start_time: Mapped[dt.time] = mapped_column(Time)
    end_time: Mapped[dt.time] = mapped_column(Time)  # may be earlier than start_time (crosses midnight)


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (UniqueConstraint("user_id", "key", name="uq_notifications_user_key"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = user_fk()
    # Identifies what the notification is about so the same one is never created twice
    key: Mapped[str] = mapped_column(String(100))
    type: Mapped[str] = mapped_column(String(20))  # morning | reminder | missed | review | deadline
    title: Mapped[str] = mapped_column(String(200))
    message: Mapped[str] = mapped_column(Text)
    time: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    # Deleted notifications are hidden, not removed, so they aren't generated again
    deleted: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")



class QuizQuestion(Base):
    __tablename__ = "quiz_questions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = user_fk()
    task_id: Mapped[int] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"), index=True)
    prompt: Mapped[str] = mapped_column(Text)
    options: Mapped[list] = mapped_column(JSON)
    correct_index: Mapped[int] = mapped_column(Integer)
    explanation: Mapped[str] = mapped_column(Text, default="")

    task: Mapped[Task] = relationship()


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = user_fk()
    task_id: Mapped[int] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"), index=True)
    score: Mapped[int] = mapped_column(Integer)
    total: Mapped[int] = mapped_column(Integer)
    submitted_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
