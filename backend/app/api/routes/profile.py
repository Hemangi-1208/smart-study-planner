import datetime as dt

from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.models import User
from app.schemas.study import ExamOut, Profile
from app.services.progress import list_exams

router = APIRouter(tags=["profile"])


def _profile(user: User) -> Profile:
    return Profile(
        name=user.full_name, email=user.email, education_level=user.education_level,
        timezone=user.timezone, preferred_study_hours=user.preferred_study_hours,
        high_energy_period=user.high_energy_period, focus_duration=user.focus_duration,
        break_duration=user.break_duration, availability=user.availability,
    )


@router.get("/profile", response_model=Profile, response_model_by_alias=True)
def get_profile(user: CurrentUser):
    return _profile(user)


@router.put("/profile", response_model=Profile, response_model_by_alias=True)
def update_profile(data: Profile, db: DbSession, user: CurrentUser):
    """Save name and study preferences. The email in the body is ignored: changing it needs
    the current password, so it goes through PATCH /api/auth/me."""
    user.full_name = data.name
    user.education_level = data.education_level
    user.timezone = data.timezone
    user.preferred_study_hours = data.preferred_study_hours
    user.high_energy_period = data.high_energy_period
    user.focus_duration = data.focus_duration
    user.break_duration = data.break_duration
    user.availability = {day: a.model_dump() for day, a in data.availability.items()}
    db.commit()
    return _profile(user)


@router.get("/exams", response_model=list[ExamOut], tags=["exams"])
def get_exams(db: DbSession, user: CurrentUser):
    """Upcoming exams, one per subject (from its exam date), with preparation progress."""
    return list_exams(db, user, dt.date.today())
