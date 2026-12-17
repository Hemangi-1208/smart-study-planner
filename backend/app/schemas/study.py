"""Request/response models for study data.

They speak the same JSON shape as the frontend types (camelCase keys, ids as strings,
dates as "YYYY-MM-DD", times as "HH:MM").
"""

import datetime as dt
from typing import Annotated, Literal

from pydantic import (
    AfterValidator, BaseModel, ConfigDict, EmailStr, Field, PlainSerializer, field_validator,
    model_validator,
)
from pydantic.alias_generators import to_camel

# Ids are integers in the database but strings in the frontend
Id = Annotated[int, PlainSerializer(str, return_type=str)]
# Times are sent as "HH:MM"
HHMM = Annotated[dt.time, PlainSerializer(lambda t: t.strftime("%H:%M"), return_type=str)]


def _not_blank(v: str) -> str:
    v = v.strip()
    if not v:
        raise ValueError("must not be empty")
    return v


Name = Annotated[str, Field(max_length=200), AfterValidator(_not_blank)]

Difficulty = Literal["Easy", "Medium", "Hard"]
Priority = Literal["Low", "Medium", "High", "Urgent"]
TaskStatus = Literal["Pending", "In Progress", "Completed", "Missed", "Postponed"]
SessionType = Literal["Learning", "Practice", "Revision", "Assignment", "Catch-up"]
SessionStatus = Literal["Upcoming", "Completed", "Missed", "Postponed"]
CommitmentType = Literal["Class", "Work", "Meal", "Sleep", "Exercise", "Other"]
Day = Literal["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
NotificationType = Literal["morning", "reminder", "missed", "review", "deadline"]


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


# ---------- Subjects ----------
class SubjectIn(CamelModel):
    name: Name
    exam_date: dt.date
    weightage: int = Field(ge=0, le=100)
    target_score: int = Field(ge=0, le=100)


class SubjectOut(CamelModel):
    id: Id
    name: str
    exam_date: dt.date
    weightage: int
    target_score: int
    color: str
    completion_percentage: int


# ---------- Topics ----------
class TopicIn(CamelModel):
    subject_id: int
    name: Name
    difficulty: Difficulty
    estimated_hours: float = Field(gt=0, le=1000)
    completion_percentage: int = Field(default=0, ge=0, le=100)


class TopicOut(CamelModel):
    id: Id
    subject_id: Id
    name: str
    difficulty: Difficulty
    estimated_hours: float
    completion_percentage: int


# ---------- Tasks ----------
class TaskIn(CamelModel):
    subject_id: int
    title: Name
    due_date: dt.date
    estimated_hours: float = Field(gt=0, le=1000)
    priority: Priority
    status: TaskStatus


class TaskOut(CamelModel):
    id: Id
    subject_id: Id
    title: str
    due_date: dt.date
    estimated_hours: float
    priority: Priority
    status: TaskStatus


# ---------- Study sessions ----------
class SessionUpdate(CamelModel):
    """All fields optional so the frontend can send just what changed."""

    subject_id: int | None = None
    topic_id: int | None = None
    date: dt.date | None = None
    start_time: dt.time | None = None
    end_time: dt.time | None = None
    type: SessionType | None = None
    status: SessionStatus | None = None
    priority: Priority | None = None
    locked: bool | None = None

    @field_validator("topic_id", mode="before")
    @classmethod
    def empty_topic_is_none(cls, v):
        return None if v == "" else v


class SessionOut(CamelModel):
    id: Id
    subject_id: Id
    topic_id: Id | None
    date: dt.date
    start_time: HHMM
    end_time: HHMM
    type: SessionType
    status: SessionStatus
    priority: Priority
    locked: bool


class GenerateOut(CamelModel):
    created: int
    message: str
    sessions: list[SessionOut]


# ---------- Exams (derived from subjects) ----------
class ExamOut(CamelModel):
    id: Id
    subject_id: Id
    name: str
    date: dt.date
    completion_percentage: int
    remaining_topics: int
    total_topics: int
    revision_progress: int
    practice_progress: int


# ---------- Commitments ----------
class CommitmentIn(CamelModel):
    type: CommitmentType
    title: Name
    day: Day
    start_time: dt.time
    end_time: dt.time

    @model_validator(mode="after")
    def check_times(self):
        if self.start_time == self.end_time:
            raise ValueError("Start and end time must be different")
        return self


class CommitmentOut(CamelModel):
    id: Id
    type: CommitmentType
    title: str
    day: Day
    start_time: HHMM
    end_time: HHMM


# ---------- Notifications ----------
class NotificationOut(CamelModel):
    id: Id
    type: NotificationType
    title: str
    message: str
    time: dt.datetime
    read: bool


# ---------- Profile ----------
class DayAvailability(BaseModel):
    available: bool
    startTime: str = Field(pattern=r"^\d{2}:\d{2}$")
    endTime: str = Field(pattern=r"^\d{2}:\d{2}$")


class Profile(CamelModel):
    name: Name
    email: EmailStr
    education_level: str = Field(default="", max_length=200)
    timezone: str = Field(default="", max_length=100)
    preferred_study_hours: float = Field(gt=0, le=16)
    high_energy_period: str = Field(max_length=50)
    focus_duration: int = Field(ge=15, le=60)
    break_duration: int = Field(ge=0, le=60)
    availability: dict[Day, DayAvailability]



# ---------- Task quizzes ----------
class QuizQuestionIn(CamelModel):
    prompt: Name
    options: list[Name] = Field(min_length=2, max_length=6)
    correct_index: int = Field(ge=0, le=5)
    explanation: str = Field(default="", max_length=1000)

    @model_validator(mode="after")
    def valid_answer_index(self):
        if self.correct_index >= len(self.options):
            raise ValueError("Correct answer must match one of the options")
        if len(set(option.strip().casefold() for option in self.options)) != len(self.options):
            raise ValueError("Quiz options must be different")
        return self


class QuizQuestionOut(CamelModel):
    id: Id
    prompt: str
    options: list[str]


class QuizAnswerIn(CamelModel):
    question_id: int
    selected_index: int = Field(ge=0, le=5)


class QuizSubmitIn(CamelModel):
    answers: list[QuizAnswerIn] = Field(min_length=1)


class QuizResultItem(CamelModel):
    question_id: Id
    selected_index: int
    correct_index: int
    is_correct: bool
    explanation: str


class QuizSubmitOut(CamelModel):
    score: int
    total: int
    results: list[QuizResultItem]


class TaskQuizOut(CamelModel):
    task_id: Id
    task_title: str
    subject_name: str
    questions: list[QuizQuestionOut]
    attempted: bool
    attempts_used: int = 0
    max_attempts: int = 2
    latest_score: int | None = None
    latest_total: int | None = None
