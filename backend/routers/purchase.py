import random
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/purchases", tags=["Purchases & Suppliers"])


class SupplierPayload(BaseModel):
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


class PurchaseItemPayload(BaseModel):
    item_code: str
    qty: float = Field(gt=0)
    rate: float = Field(ge=0)
    total: float | None = None


class PurchaseBillPayload(BaseModel):
    bill_no: str = Field(min_length=1, max_length=60)
    supid: str
    items: List[PurchaseItemPayload]
    total_amount: float | None = None
    cash_paid: float = 0.0
    bank_paid: float = 0.0
    bank_id: int | None = None
    staff_id: int | None = None
    staff_name: str | None = None


class PurchaseReturnPayload(BaseModel):
    supid: str
    items: List[PurchaseItemPayload]
    total_return_amount: float | None = None


def _ensure_bank(db: Session, bank_id: int | None) -> models.Bank | None:
    if not bank_id:
        return None
    bank = db.query(models.Bank).filter(models.Bank.id == bank_id).first()
    if not bank:
        raise HTTPException(status_code=404, detail="Bank not found")
    return bank


def _calculate_purchase_total(items: list[PurchaseItemPayload]) -> float:
    return round(sum((item.total if item.total is not None else item.qty * item.rate) for item in items), 2)


@router.post("/supplier")
def create_supplier(payload: SupplierPayload, db: Session = Depends(get_db)):
    supid = payload.supid.strip().upper()
    exists = db.query(models.Supplier).filter(models.Supplier.supid == supid).first()
    if exists:
        raise HTTPException(status_code=400, detail="Supplier ID already exists")

    supplier = models.Supplier(**payload.model_dump())
    supplier.supid = supid
    db.add(supplier)
    db.commit()
    db.refresh(supplier)
    return supplier


@router.get("/supplier")
def list_suppliers(
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(models.Supplier)
    if q:
        term = f"%{q.strip()}%"
        query = query.filter(
            models.Supplier.supid.ilike(term)
            | models.Supplier.suplier.ilike(term)
            | models.Supplier.company.ilike(term)
        )
    return query.order_by(models.Supplier.suplier.asc()).all()


@router.get("/supplier/{supid}")
def get_supplier(supid: str, db: Session = Depends(get_db)):
    supplier = db.query(models.Supplier).filter(models.Supplier.supid == supid).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return supplier


@router.put("/supplier/{supid}")
def update_supplier(supid: str, payload: SupplierPayload, db: Session = Depends(get_db)):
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


@router.delete("/supplier/{supid}")
def delete_supplier(supid: str, db: Session = Depends(get_db)):
    supplier = db.query(models.Supplier).filter(models.Supplier.supid == supid).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    db.delete(supplier)
    db.commit()
    return {"status": "success", "message": "Supplier deleted"}


@router.post("/inward")
def create_purchase(payload: PurchaseBillPayload, db: Session = Depends(get_db)):
    supplier = db.query(models.Supplier).filter(models.Supplier.supid == payload.supid).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    if not payload.items:
        raise HTTPException(status_code=400, detail="At least one item is required")

    bank = _ensure_bank(db, payload.bank_id) if payload.bank_paid > 0 else None

    computed_total = _calculate_purchase_total(payload.items)
    total_amount = round(payload.total_amount if payload.total_amount is not None else computed_total, 2)

    payment_total = round(payload.cash_paid + payload.bank_paid, 2)
    credit_balance = round(total_amount - payment_total, 2)

    bill = models.PurchaseBill(
        bill_no=payload.bill_no.strip(),
        token_code=str(random.randint(1000, 9999)),
        supid=supplier.supid,
        staff_id=payload.staff_id,
        staff_name=(payload.staff_name or "SYSTEM").strip().upper(),
        total_amount=total_amount,
        cash_paid=payload.cash_paid,
        bank_paid=payload.bank_paid,
        bank_id=payload.bank_id,
        credit_balance=credit_balance,
    )
    db.add(bill)
    db.flush()

    for row in payload.items:
        line_total = round(row.total if row.total is not None else row.qty * row.rate, 2)
        item = db.query(models.Inventory).filter(models.Inventory.item_code == row.item_code).first()
        if not item:
            raise HTTPException(status_code=404, detail=f"Inventory item not found: {row.item_code}")

        db.add(
            models.PurchaseItem(
                bill_id=bill.id,
                item_code=row.item_code,
                qty=row.qty,
                rate=row.rate,
                total=line_total,
            )
        )

        item.stock += row.qty
        item.price = row.rate

    if credit_balance > 0:
        supplier.balance += credit_balance

    if bank and payload.bank_paid > 0:
        bank.current_balance -= payload.bank_paid

    db.commit()
    db.refresh(bill)

    return {"status": "success", "bill_id": bill.id, "token": bill.token_code}


@router.get("/inward")
def list_purchases(
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    return db.query(models.PurchaseBill).order_by(models.PurchaseBill.date.desc()).limit(limit).all()


@router.get("/inward/{bill_id}")
def get_purchase_details(bill_id: int, db: Session = Depends(get_db)):
    bill = db.query(models.PurchaseBill).filter(models.PurchaseBill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Purchase bill not found")

    items = db.query(models.PurchaseItem).filter(models.PurchaseItem.bill_id == bill.id).all()
    return {
        "bill": bill,
        "items": items,
    }


@router.put("/inward/{bill_id}")
def update_purchase(bill_id: int, payload: PurchaseBillPayload, db: Session = Depends(get_db)):
    bill = db.query(models.PurchaseBill).filter(models.PurchaseBill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Purchase bill not found")

    old_supplier = db.query(models.Supplier).filter(models.Supplier.supid == bill.supid).first()
    old_bank = db.query(models.Bank).filter(models.Bank.id == bill.bank_id).first() if bill.bank_id else None

    old_items = db.query(models.PurchaseItem).filter(models.PurchaseItem.bill_id == bill_id).all()
    for old in old_items:
        item = db.query(models.Inventory).filter(models.Inventory.item_code == old.item_code).first()
        if item:
            item.stock -= old.qty

    if old_supplier and bill.credit_balance > 0:
        old_supplier.balance -= bill.credit_balance

    if old_bank and bill.bank_paid > 0:
        old_bank.current_balance += bill.bank_paid

    db.query(models.PurchaseItem).filter(models.PurchaseItem.bill_id == bill_id).delete()

    supplier = db.query(models.Supplier).filter(models.Supplier.supid == payload.supid).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    bank = _ensure_bank(db, payload.bank_id) if payload.bank_paid > 0 else None

    computed_total = _calculate_purchase_total(payload.items)
    total_amount = round(payload.total_amount if payload.total_amount is not None else computed_total, 2)
    payment_total = round(payload.cash_paid + payload.bank_paid, 2)
    credit_balance = round(total_amount - payment_total, 2)

    bill.bill_no = payload.bill_no.strip()
    bill.supid = supplier.supid
    bill.staff_id = payload.staff_id
    bill.staff_name = (payload.staff_name or bill.staff_name or "SYSTEM").strip().upper()
    bill.total_amount = total_amount
    bill.cash_paid = payload.cash_paid
    bill.bank_paid = payload.bank_paid
    bill.bank_id = payload.bank_id
    bill.credit_balance = credit_balance

    for row in payload.items:
        line_total = round(row.total if row.total is not None else row.qty * row.rate, 2)
        item = db.query(models.Inventory).filter(models.Inventory.item_code == row.item_code).first()
        if not item:
            raise HTTPException(status_code=404, detail=f"Inventory item not found: {row.item_code}")

        db.add(
            models.PurchaseItem(
                bill_id=bill.id,
                item_code=row.item_code,
                qty=row.qty,
                rate=row.rate,
                total=line_total,
            )
        )
        item.stock += row.qty
        item.price = row.rate

    if credit_balance > 0:
        supplier.balance += credit_balance

    if bank and payload.bank_paid > 0:
        bank.current_balance -= payload.bank_paid

    db.commit()
    return {"status": "success", "message": "Purchase bill updated"}


@router.delete("/inward/{bill_id}")
def delete_purchase(bill_id: int, db: Session = Depends(get_db)):
    bill = db.query(models.PurchaseBill).filter(models.PurchaseBill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Purchase bill not found")

    items = db.query(models.PurchaseItem).filter(models.PurchaseItem.bill_id == bill.id).all()
    for row in items:
        product = db.query(models.Inventory).filter(models.Inventory.item_code == row.item_code).first()
        if product:
            product.stock -= row.qty

    supplier = db.query(models.Supplier).filter(models.Supplier.supid == bill.supid).first()
    if supplier and bill.credit_balance > 0:
        supplier.balance -= bill.credit_balance

    bank = db.query(models.Bank).filter(models.Bank.id == bill.bank_id).first() if bill.bank_id else None
    if bank and bill.bank_paid > 0:
        bank.current_balance += bill.bank_paid

    db.query(models.PurchaseItem).filter(models.PurchaseItem.bill_id == bill.id).delete()
    db.delete(bill)
    db.commit()
    return {"status": "success", "message": "Purchase deleted and stock adjusted"}


@router.post("/return")
def purchase_return(payload: PurchaseReturnPayload, db: Session = Depends(get_db)):
    supplier = db.query(models.Supplier).filter(models.Supplier.supid == payload.supid).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    total_return = payload.total_return_amount
    if total_return is None:
        total_return = round(sum((item.total if item.total is not None else item.qty * item.rate) for item in payload.items), 2)

    for row in payload.items:
        item = db.query(models.Inventory).filter(models.Inventory.item_code == row.item_code).first()
        if not item:
            raise HTTPException(status_code=404, detail=f"Inventory item not found: {row.item_code}")
        if item.stock < row.qty:
            raise HTTPException(status_code=400, detail=f"Insufficient stock to return for {row.item_code}")
        item.stock -= row.qty

    supplier.balance -= total_return
    db.commit()

    return {
        "status": "success",
        "message": "Purchase return processed",
        "supplier_balance": supplier.balance,
    }
