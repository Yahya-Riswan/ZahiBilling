from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/attendance", tags=["Attendance"])


class AttendanceRequest(BaseModel):
    staff_id: int


@router.post("/check-in")
def check_in(payload: AttendanceRequest, db: Session = Depends(get_db)):
    today = date.today()
    existing = (
        db.query(models.Attendance)
        .filter(models.Attendance.staff_id == payload.staff_id, models.Attendance.date == today)
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Already checked in for today")

    staff = db.query(models.User).filter(models.User.id == payload.staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")

    entry = models.Attendance(
        staff_id=payload.staff_id,
        staff_name=staff.username,
        date=today,
        check_in=datetime.now(),
        status="PRESENT",
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)

    return {"status": "Checked In", "time": entry.check_in}


@router.post("/check-out")
def check_out(payload: AttendanceRequest, db: Session = Depends(get_db)):
    today = date.today()
    entry = (
        db.query(models.Attendance)
        .filter(models.Attendance.staff_id == payload.staff_id, models.Attendance.date == today)
        .first()
    )

    if not entry or not entry.check_in:
        raise HTTPException(status_code=400, detail="No check-in record found for today")

    if entry.check_out:
        raise HTTPException(status_code=400, detail="Already checked out")

    entry.check_out = datetime.now()
    duration = entry.check_out - entry.check_in
    entry.work_hours = round(duration.total_seconds() / 3600, 2)

    db.commit()
    return {"status": "Checked Out", "hours_worked": entry.work_hours}


@router.get("/report/{report_date}")
def get_daily_report(report_date: date, db: Session = Depends(get_db)):
    return (
        db.query(models.Attendance)
        .filter(models.Attendance.date == report_date)
        .order_by(models.Attendance.staff_name.asc())
        .all()
    )
