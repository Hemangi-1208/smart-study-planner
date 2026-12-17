from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession, get_owned
from app.models import StudySession, Subject, Topic
from app.schemas.study import GenerateOut, SessionOut, SessionUpdate
from app.services.scheduler import generate_timetable

router = APIRouter(prefix="/sessions", tags=["study sessions"])


def _all(db: DbSession, user_id: int):
    return db.scalars(
        select(StudySession)
        .where(StudySession.user_id == user_id)
        .order_by(StudySession.date, StudySession.start_time)
    ).all()


@router.get("", response_model=list[SessionOut])
def get_sessions(db: DbSession, user: CurrentUser):
    return _all(db, user.id)


@router.post("/generate", response_model=GenerateOut)
def generate(db: DbSession, user: CurrentUser):
    """Regenerate the next two weeks of the timetable. Returns all sessions, how many were
    created, and a message (which explains what to add when nothing could be scheduled)."""
    result = generate_timetable(db, user)
    return GenerateOut(created=result.created, message=result.message, sessions=_all(db, user.id))


@router.patch("/{session_id}", response_model=SessionOut)
def update_session(session_id: int, data: SessionUpdate, db: DbSession, user: CurrentUser):
    session = get_owned(db, StudySession, session_id, user, "Session")
    changes = data.model_dump(exclude_unset=True)

    if "subject_id" in changes:
        if changes["subject_id"] is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Subject is required")
        get_owned(db, Subject, changes["subject_id"], user, "Subject")
    topic_id = changes.get("topic_id", session.topic_id)
    if topic_id is not None:
        topic = get_owned(db, Topic, topic_id, user, "Topic")
        if topic.subject_id != changes.get("subject_id", session.subject_id):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Topic does not belong to this subject")

    for key, value in changes.items():
        if value is not None or key == "topic_id":
            setattr(session, key, value)
    if session.end_time <= session.start_time:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "End time must be after start time")
    db.commit()
    return session


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(session_id: int, db: DbSession, user: CurrentUser):
    db.delete(get_owned(db, StudySession, session_id, user, "Session"))
    db.commit()
