from fastapi import APIRouter, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession, get_owned
from app.models import Subject, Topic
from app.schemas.study import TopicIn, TopicOut

router = APIRouter(prefix="/topics", tags=["topics"])


@router.get("", response_model=list[TopicOut])
def get_topics(db: DbSession, user: CurrentUser):
    return db.scalars(select(Topic).where(Topic.user_id == user.id).order_by(Topic.id)).all()


@router.post("", response_model=TopicOut, status_code=status.HTTP_201_CREATED)
def create_topic(data: TopicIn, db: DbSession, user: CurrentUser):
    get_owned(db, Subject, data.subject_id, user, "Subject")
    topic = Topic(user_id=user.id, **data.model_dump())
    db.add(topic)
    db.commit()
    return topic


@router.put("/{topic_id}", response_model=TopicOut)
def update_topic(topic_id: int, data: TopicIn, db: DbSession, user: CurrentUser):
    topic = get_owned(db, Topic, topic_id, user, "Topic")
    get_owned(db, Subject, data.subject_id, user, "Subject")
    for key, value in data.model_dump().items():
        setattr(topic, key, value)
    db.commit()
    return topic


@router.delete("/{topic_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_topic(topic_id: int, db: DbSession, user: CurrentUser):
    db.delete(get_owned(db, Topic, topic_id, user, "Topic"))
    db.commit()
