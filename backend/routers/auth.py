from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/users", tags=["Staff Management"])


class UserCreate(BaseModel):
    username: str = Field(min_length=2, max_length=50)
    password: str = Field(min_length=1, max_length=100)
    role: str = Field(default="STAFF", max_length=30)


class UserUpdate(BaseModel):
    password: str | None = Field(default=None, min_length=1, max_length=100)
    role: str | None = Field(default=None, max_length=30)


class LoginRequest(BaseModel):
    username: str
    password: str


@router.post("/")
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.username == payload.username.strip()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    user = models.User(
        username=payload.username.strip().upper(),
        password=payload.password,
        role=payload.role.strip().upper(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.get("/")
def list_users(db: Session = Depends(get_db)):
    return db.query(models.User).order_by(models.User.username.asc()).all()


@router.get("/{user_id}")
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.put("/{user_id}")
def update_user(user_id: int, payload: UserUpdate, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    updates = payload.model_dump(exclude_none=True)
    if "role" in updates and updates["role"] is not None:
        updates["role"] = updates["role"].strip().upper()

    for key, value in updates.items():
        setattr(user, key, value)

    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    db.delete(user)
    db.commit()
    return {"status": "success", "message": "User deleted"}


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    username = payload.username.strip().upper()
    user = (
        db.query(models.User)
        .filter(models.User.username == username, models.User.password == payload.password)
        .first()
    )

    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password")

    return {
        "status": "success",
        "user": {
            "id": user.id,
            "username": user.username,
            "role": user.role,
        },
    }
