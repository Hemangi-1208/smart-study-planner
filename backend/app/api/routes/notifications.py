from fastapi import APIRouter, status
from sqlalchemy import select, update

from app.api.deps import CurrentUser, DbSession, get_owned
from app.models import Notification
from app.schemas.study import NotificationOut
from app.services.notifications import sync_notifications

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationOut])
def get_notifications(db: DbSession, user: CurrentUser):
    sync_notifications(db, user)
    return db.scalars(
        select(Notification)
        .where(Notification.user_id == user.id, Notification.deleted.is_(False))
        .order_by(Notification.time.desc(), Notification.id.desc())
    ).all()


@router.post("/read-all", status_code=status.HTTP_204_NO_CONTENT)
def mark_all_read(db: DbSession, user: CurrentUser):
    db.execute(update(Notification).where(Notification.user_id == user.id).values(read=True))
    db.commit()


@router.post("/{notification_id}/read", response_model=NotificationOut)
def mark_read(notification_id: int, db: DbSession, user: CurrentUser):
    notification = get_owned(db, Notification, notification_id, user, "Notification")
    notification.read = True
    db.commit()
    return notification


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_notification(notification_id: int, db: DbSession, user: CurrentUser):
    notification = get_owned(db, Notification, notification_id, user, "Notification")
    notification.deleted = True
    db.commit()
