from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/suppliers", tags=["Suppliers"])


class SupplierSchema(BaseModel):
    supid: str = Field(min_length=1, max_length=50)
    suplier: str = Field(min_length=1, max_length=200)
    company: str | None = ""
    phone: str | None = ""
    address1: str | None = ""
    address2: str | None = ""
    address3: str | None = ""
    gst: str | None = ""
    balance: float = 0.0
    credit_limit: float = 0.0


@router.post("/")
def create_supplier(payload: SupplierSchema, db: Session = Depends(get_db)):
    supid = payload.supid.strip().upper()
    existing = db.query(models.Supplier).filter(models.Supplier.supid == supid).first()
    if existing:
        raise HTTPException(status_code=400, detail="Supplier ID already exists")

    supplier = models.Supplier(**payload.model_dump())
    supplier.supid = supid
    db.add(supplier)
    db.commit()
    db.refresh(supplier)
    return supplier


@router.get("/")
def read_suppliers(q: str | None = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(models.Supplier)
    if q:
        term = f"%{q.strip()}%"
        query = query.filter(
            models.Supplier.supid.ilike(term)
            | models.Supplier.suplier.ilike(term)
            | models.Supplier.company.ilike(term)
        )
    return query.order_by(models.Supplier.suplier.asc()).all()


@router.get("/{supid}")
def read_supplier(supid: str, db: Session = Depends(get_db)):
    supplier = db.query(models.Supplier).filter(models.Supplier.supid == supid).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return supplier


@router.put("/{supid}")
def update_supplier(supid: str, payload: SupplierSchema, db: Session = Depends(get_db)):
    supplier = db.query(models.Supplier).filter(models.Supplier.supid == supid).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    next_id = payload.supid.strip().upper()
    if next_id != supid:
        duplicate = db.query(models.Supplier).filter(models.Supplier.supid == next_id).first()
        if duplicate:
            raise HTTPException(status_code=400, detail="Another supplier already uses this ID")

    for key, value in payload.model_dump().items():
        setattr(supplier, key, value)
    supplier.supid = next_id

    db.commit()
    db.refresh(supplier)
    return supplier


@router.delete("/{supid}")
def delete_supplier(supid: str, db: Session = Depends(get_db)):
    supplier = db.query(models.Supplier).filter(models.Supplier.supid == supid).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    db.delete(supplier)
    db.commit()
    return {"status": "success", "message": "Supplier deleted"}
