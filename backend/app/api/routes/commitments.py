from fastapi import APIRouter, status
from sqlalchemy import case, select

from app.api.deps import CurrentUser, DbSession, get_owned
from app.models import Commitment
from app.models.user import DAYS
from app.schemas.study import CommitmentIn, CommitmentOut

router = APIRouter(prefix="/commitments", tags=["commitments"])

_day_order = case({day: i for i, day in enumerate(DAYS)}, value=Commitment.day)


@router.get("", response_model=list[CommitmentOut])
def get_commitments(db: DbSession, user: CurrentUser):
    return db.scalars(
        select(Commitment).where(Commitment.user_id == user.id).order_by(_day_order, Commitment.start_time)
    ).all()


@router.post("", response_model=CommitmentOut, status_code=status.HTTP_201_CREATED)
def create_commitment(data: CommitmentIn, db: DbSession, user: CurrentUser):
    commitment = Commitment(user_id=user.id, **data.model_dump())
    db.add(commitment)
    db.commit()
    return commitment


@router.put("/{commitment_id}", response_model=CommitmentOut)
def update_commitment(commitment_id: int, data: CommitmentIn, db: DbSession, user: CurrentUser):
    commitment = get_owned(db, Commitment, commitment_id, user, "Commitment")
    for key, value in data.model_dump().items():
        setattr(commitment, key, value)
    db.commit()
    return commitment


@router.delete("/{commitment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_commitment(commitment_id: int, db: DbSession, user: CurrentUser):
    db.delete(get_owned(db, Commitment, commitment_id, user, "Commitment"))
    db.commit()
