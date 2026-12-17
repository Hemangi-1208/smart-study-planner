from fastapi import APIRouter, status
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DbSession, get_owned
from app.models import Subject, Topic
from app.schemas.study import SubjectIn, SubjectOut
from app.services.progress import list_subjects, subject_out

router = APIRouter(prefix="/subjects", tags=["subjects"])

COLORS = ["#6366f1", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#3b82f6", "#ef4444", "#14b8a6"]


def _out(db: DbSession, subject: Subject) -> SubjectOut:
    topics = list(db.scalars(select(Topic).where(Topic.subject_id == subject.id)))
    return subject_out(subject, topics)


@router.get("", response_model=list[SubjectOut])
def get_subjects(db: DbSession, user: CurrentUser):
    return list_subjects(db, user)


@router.post("", response_model=SubjectOut, status_code=status.HTTP_201_CREATED)
def create_subject(data: SubjectIn, db: DbSession, user: CurrentUser):
    count = db.scalar(select(func.count()).select_from(Subject).where(Subject.user_id == user.id))
    subject = Subject(user_id=user.id, color=COLORS[count % len(COLORS)], **data.model_dump())
    db.add(subject)
    db.commit()
    return _out(db, subject)


@router.put("/{subject_id}", response_model=SubjectOut)
def update_subject(subject_id: int, data: SubjectIn, db: DbSession, user: CurrentUser):
    subject = get_owned(db, Subject, subject_id, user, "Subject")
    for key, value in data.model_dump().items():
        setattr(subject, key, value)
    db.commit()
    return _out(db, subject)


@router.delete("/{subject_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subject(subject_id: int, db: DbSession, user: CurrentUser):
    """Also deletes the subject's topics, tasks and sessions (ON DELETE CASCADE)."""
    db.delete(get_owned(db, Subject, subject_id, user, "Subject"))
    db.commit()
