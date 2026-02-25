import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/accounts", tags=["Financial Documents"])


class CreditNotePayload(BaseModel):
    note_no: str = Field(min_length=1, max_length=60)
    cusid: str
    amount: float = Field(gt=0)
    reason: str | None = ""
    staff_name: str | None = None
    date: datetime.date | None = None


class DebitNotePayload(BaseModel):
    note_no: str = Field(min_length=1, max_length=60)
    supid: str
    amount: float = Field(gt=0)
    reason: str | None = ""
    staff_name: str | None = None
    date: datetime.date | None = None


class ReceiptPayload(BaseModel):
    receipt_no: str = Field(min_length=1, max_length=60)
    cusid: str
    amount_received: float = Field(gt=0)
    payment_mode: str = Field(pattern="^(CASH|BANK)$")
    bank_id: int | None = None
    staff_name: str | None = None
    date: datetime.date | None = None


@router.post("/credit-note")
def create_credit_note(payload: CreditNotePayload, db: Session = Depends(get_db)):
    customer = db.query(models.Customer).filter(models.Customer.cusid == payload.cusid).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    duplicate = db.query(models.CreditNote).filter(models.CreditNote.note_no == payload.note_no.strip()).first()
    if duplicate:
        raise HTTPException(status_code=400, detail="Credit note number already exists")

    note = models.CreditNote(
        note_no=payload.note_no.strip(),
        cusid=payload.cusid,
        amount=payload.amount,
        reason=payload.reason,
        staff_name=(payload.staff_name or "SYSTEM").strip().upper(),
        date=payload.date or datetime.date.today(),
    )

    customer.balance -= payload.amount
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


@router.get("/credit-note")
def list_credit_notes(db: Session = Depends(get_db)):
    return db.query(models.CreditNote).order_by(models.CreditNote.date.desc(), models.CreditNote.id.desc()).all()


@router.get("/credit-note/{note_id}")
def get_credit_note(note_id: int, db: Session = Depends(get_db)):
    note = db.query(models.CreditNote).filter(models.CreditNote.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Credit note not found")
    return note


@router.put("/credit-note/{note_id}")
def update_credit_note(note_id: int, payload: CreditNotePayload, db: Session = Depends(get_db)):
    note = db.query(models.CreditNote).filter(models.CreditNote.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Credit note not found")

    old_customer = db.query(models.Customer).filter(models.Customer.cusid == note.cusid).first()
    if old_customer:
        old_customer.balance += note.amount

    new_customer = db.query(models.Customer).filter(models.Customer.cusid == payload.cusid).first()
    if not new_customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    new_customer.balance -= payload.amount

    note.note_no = payload.note_no.strip()
    note.cusid = payload.cusid
    note.amount = payload.amount
    note.reason = payload.reason
    note.staff_name = (payload.staff_name or note.staff_name or "SYSTEM").strip().upper()
    note.date = payload.date or note.date

    db.commit()
    db.refresh(note)
    return note


@router.delete("/credit-note/{note_id}")
def delete_credit_note(note_id: int, db: Session = Depends(get_db)):
    note = db.query(models.CreditNote).filter(models.CreditNote.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Credit note not found")

    customer = db.query(models.Customer).filter(models.Customer.cusid == note.cusid).first()
    if customer:
        customer.balance += note.amount

    db.delete(note)
    db.commit()
    return {"status": "success", "message": "Credit note deleted"}


@router.post("/debit-note")
def create_debit_note(payload: DebitNotePayload, db: Session = Depends(get_db)):
    supplier = db.query(models.Supplier).filter(models.Supplier.supid == payload.supid).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    duplicate = db.query(models.DebitNote).filter(models.DebitNote.note_no == payload.note_no.strip()).first()
    if duplicate:
        raise HTTPException(status_code=400, detail="Debit note number already exists")

    note = models.DebitNote(
        note_no=payload.note_no.strip(),
        supid=payload.supid,
        amount=payload.amount,
        reason=payload.reason,
        staff_name=(payload.staff_name or "SYSTEM").strip().upper(),
        date=payload.date or datetime.date.today(),
    )

    supplier.balance -= payload.amount
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


@router.get("/debit-note")
def list_debit_notes(db: Session = Depends(get_db)):
    return db.query(models.DebitNote).order_by(models.DebitNote.date.desc(), models.DebitNote.id.desc()).all()


@router.delete("/debit-note/{note_id}")
def delete_debit_note(note_id: int, db: Session = Depends(get_db)):
    note = db.query(models.DebitNote).filter(models.DebitNote.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Debit note not found")

    supplier = db.query(models.Supplier).filter(models.Supplier.supid == note.supid).first()
    if supplier:
        supplier.balance += note.amount

    db.delete(note)
    db.commit()
    return {"status": "success", "message": "Debit note deleted"}


@router.post("/receipt")
def create_receipt(payload: ReceiptPayload, db: Session = Depends(get_db)):
    customer = db.query(models.Customer).filter(models.Customer.cusid == payload.cusid).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    duplicate = db.query(models.Receipt).filter(models.Receipt.receipt_no == payload.receipt_no.strip()).first()
    if duplicate:
        raise HTTPException(status_code=400, detail="Receipt number already exists")

    bank = None
    if payload.payment_mode == "BANK":
        if not payload.bank_id:
            raise HTTPException(status_code=400, detail="bank_id is required for BANK receipts")
        bank = db.query(models.Bank).filter(models.Bank.id == payload.bank_id).first()
        if not bank:
            raise HTTPException(status_code=404, detail="Bank not found")

    receipt = models.Receipt(
        receipt_no=payload.receipt_no.strip(),
        cusid=payload.cusid,
        amount_received=payload.amount_received,
        payment_mode=payload.payment_mode,
        bank_id=payload.bank_id,
        staff_name=(payload.staff_name or "SYSTEM").strip().upper(),
        date=payload.date or datetime.date.today(),
    )

    customer.balance -= payload.amount_received
    if bank:
        bank.current_balance += payload.amount_received

    db.add(receipt)
    db.commit()
    db.refresh(receipt)
    return receipt


@router.get("/receipt")
def list_receipts(db: Session = Depends(get_db)):
    return db.query(models.Receipt).order_by(models.Receipt.date.desc(), models.Receipt.id.desc()).all()


@router.delete("/receipt/{receipt_id}")
def delete_receipt(receipt_id: int, db: Session = Depends(get_db)):
    receipt = db.query(models.Receipt).filter(models.Receipt.id == receipt_id).first()
    if not receipt:
        raise HTTPException(status_code=404, detail="Receipt not found")

    customer = db.query(models.Customer).filter(models.Customer.cusid == receipt.cusid).first()
    if customer:
        customer.balance += receipt.amount_received

    if receipt.payment_mode == "BANK" and receipt.bank_id:
        bank = db.query(models.Bank).filter(models.Bank.id == receipt.bank_id).first()
        if bank:
            bank.current_balance -= receipt.amount_received

    db.delete(receipt)
    db.commit()
    return {"status": "success", "message": "Receipt deleted"}


@router.get("/summary")
def accounts_summary(db: Session = Depends(get_db)):
    receivable = db.query(func.coalesce(func.sum(models.Customer.balance), 0.0)).scalar() or 0.0
    payable = db.query(func.coalesce(func.sum(models.Supplier.balance), 0.0)).scalar() or 0.0
    bank_balance = db.query(func.coalesce(func.sum(models.Bank.current_balance), 0.0)).scalar() or 0.0

    return {
        "accounts_receivable": round(float(receivable), 2),
        "accounts_payable": round(float(payable), 2),
        "total_bank_balance": round(float(bank_balance), 2),
    }


@router.get("/customer-ledger/{cusid}")
def customer_ledger(cusid: str, db: Session = Depends(get_db)):
    customer = db.query(models.Customer).filter(models.Customer.cusid == cusid).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    sales = db.query(models.SaleBill).filter(models.SaleBill.cusid == cusid).order_by(models.SaleBill.date.desc()).all()
    receipts = db.query(models.Receipt).filter(models.Receipt.cusid == cusid).order_by(models.Receipt.date.desc()).all()
    credits = db.query(models.CreditNote).filter(models.CreditNote.cusid == cusid).order_by(models.CreditNote.date.desc()).all()

    return {
        "customer": customer,
        "sales": sales,
        "receipts": receipts,
        "credit_notes": credits,
    }


@router.get("/supplier-ledger/{supid}")
def supplier_ledger(supid: str, db: Session = Depends(get_db)):
    supplier = db.query(models.Supplier).filter(models.Supplier.supid == supid).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    purchases = db.query(models.PurchaseBill).filter(models.PurchaseBill.supid == supid).order_by(models.PurchaseBill.date.desc()).all()
    debits = db.query(models.DebitNote).filter(models.DebitNote.supid == supid).order_by(models.DebitNote.date.desc()).all()

    return {
        "supplier": supplier,
        "purchases": purchases,
        "debit_notes": debits,
    }
