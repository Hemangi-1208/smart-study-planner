from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, Float, Integer, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base

DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def default_availability() -> dict[str, dict[str, Any]]:
    weekday = {"available": True, "startTime": "09:00", "endTime": "20:00"}
    return {
        **{day: dict(weekday) for day in DAYS[:5]},
        "Saturday": {"available": True, "startTime": "10:00", "endTime": "16:00"},
        "Sunday": {"available": False, "startTime": "10:00", "endTime": "14:00"},
    }


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))

    # Study preferences (shown on the Profile page, used by the timetable generator)
    education_level: Mapped[str] = mapped_column(String(200), default="", server_default="")
    timezone: Mapped[str] = mapped_column(String(100), default="Asia/Kolkata (IST)", server_default="Asia/Kolkata (IST)")
    preferred_study_hours: Mapped[float] = mapped_column(Float, default=4, server_default="4")
    high_energy_period: Mapped[str] = mapped_column(
        String(50), default="Morning (8 AM - 12 PM)", server_default="Morning (8 AM - 12 PM)"
    )
    focus_duration: Mapped[int] = mapped_column(Integer, default=50, server_default="50")
    break_duration: Mapped[int] = mapped_column(Integer, default=10, server_default="10")
    availability: Mapped[dict[str, Any]] = mapped_column(JSONB, default=default_availability)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
