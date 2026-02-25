import random
from datetime import datetime, timedelta
from typing import List, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/sales", tags=["Sales & Customers"])


class CustomerPayload(BaseModel):
    cusid: str = Field(min_length=1, max_length=50)
    custome: str = Field(min_length=1, max_length=200)
    company: str | None = ""
    phone: str | None = ""
    address1: str | None = ""
    address2: str | None = ""
    address3: str | None = ""
    gst: str | None = ""
    balance: float = 0.0
    credit_limit: float = 0.0


class SaleItemPayload(BaseModel):
    item_code: str
    item_name: str | None = None
    qty: float = Field(gt=0)
    unit_rate: float = Field(ge=0)
    total: float | None = None


class SaleBillPayload(BaseModel):
    inv_no: str = Field(min_length=1, max_length=60)
    cusid: str | None = None
    items: List[SaleItemPayload]
    total_amount: float | None = None
    cash_paid: float = 0.0
    bank_paid: float = 0.0
    bank_id: int | None = None
    staff_id: int | None = None
    staff_name: str | None = None
    is_credit_sale: bool = False


class SaleReturnPayload(BaseModel):
    cusid: str | None = None
    return_total: float | None = None
    items: List[SaleItemPayload]


class CashCounterSettlePayload(BaseModel):
    amount: float = Field(default=0.0, ge=0)
    payment_mode: Literal["CASH", "UPI", "BANK", "CREDIT"]
    bank_id: int | None = None
    cusid: str | None = None
    customer_name: str | None = None
    customer_phone: str | None = None
    customer_gst: str | None = None
    staff_name: str | None = None


class CashCounterCreditPayload(BaseModel):
    token_code: str
    cusid: str | None = None
    customer_name: str | None = None
    customer_phone: str | None = None
    customer_gst: str | None = None


def _ensure_bank(db: Session, bank_id: int | None) -> models.Bank | None:
    if not bank_id:
        return None
    bank = db.query(models.Bank).filter(models.Bank.id == bank_id).first()
    if not bank:
        raise HTTPException(status_code=404, detail="Bank not found")
    return bank


def _calculate_sale_total(items: list[SaleItemPayload]) -> float:
    return round(sum((item.total if item.total is not None else item.qty * item.unit_rate) for item in items), 2)


def _generate_customer_id(db: Session) -> str:
    counter = 1
    while True:
        candidate = f"CUS{datetime.now().strftime('%y%m%d')}{counter:03d}"
        exists = db.query(models.Customer).filter(models.Customer.cusid == candidate).first()
        if not exists:
            return candidate
        counter += 1


def _resolve_or_create_customer(
    db: Session,
    cusid: str | None,
    customer_name: str | None,
    customer_phone: str | None,
    customer_gst: str | None,
) -> models.Customer:
    if cusid:
        customer = db.query(models.Customer).filter(models.Customer.cusid == cusid.strip().upper()).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")
        return customer

    if not customer_name or not customer_name.strip():
        raise HTTPException(status_code=400, detail="Customer name is required for new credit customer")

    new_customer = models.Customer(
        cusid=_generate_customer_id(db),
        custome=customer_name.strip(),
        phone=(customer_phone or "").strip(),
        gst=(customer_gst or "").strip(),
        balance=0.0,
        credit_limit=0.0,
    )
    db.add(new_customer)
    db.flush()
    return new_customer


def _generate_hour_token(db: Session) -> str:
    now = datetime.utcnow()
    hour_start = now.replace(minute=0, second=0, microsecond=0)
    hour_end = hour_start + timedelta(hours=1)

    existing = {
        token
        for (token,) in db.query(models.SaleBill.token_code)
        .filter(models.SaleBill.date >= hour_start, models.SaleBill.date < hour_end)
        .all()
        if token
    }

    for _ in range(10000):
        token = str(random.randint(1000, 9999))
        if token not in existing:
            return token

    raise HTTPException(status_code=500, detail="Unable to generate unique token")


@router.post("/customer")
def create_customer(payload: CustomerPayload, db: Session = Depends(get_db)):
    cusid = payload.cusid.strip().upper()
    exists = db.query(models.Customer).filter(models.Customer.cusid == cusid).first()
    if exists:
        raise HTTPException(status_code=400, detail="Customer ID already exists")

    customer = models.Customer(**payload.model_dump())
    customer.cusid = cusid
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


@router.get("/customer")
def list_customers(q: str | None = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(models.Customer)
    if q:
        term = f"%{q.strip()}%"
        query = query.filter(
            models.Customer.cusid.ilike(term)
            | models.Customer.custome.ilike(term)
            | models.Customer.company.ilike(term)
        )
    return query.order_by(models.Customer.custome.asc()).all()


@router.get("/customer/{cusid}")
def get_customer(cusid: str, db: Session = Depends(get_db)):
    customer = db.query(models.Customer).filter(models.Customer.cusid == cusid).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer


@router.put("/customer/{cusid}")
def update_customer(cusid: str, payload: CustomerPayload, db: Session = Depends(get_db)):
    customer = db.query(models.Customer).filter(models.Customer.cusid == cusid).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    next_id = payload.cusid.strip().upper()
    if next_id != cusid:
        duplicate = db.query(models.Customer).filter(models.Customer.cusid == next_id).first()
        if duplicate:
            raise HTTPException(status_code=400, detail="Another customer already uses this ID")

    for key, value in payload.model_dump().items():
        setattr(customer, key, value)
    customer.cusid = next_id

    db.commit()
    db.refresh(customer)
    return customer


@router.delete("/customer/{cusid}")
def delete_customer(cusid: str, db: Session = Depends(get_db)):
    customer = db.query(models.Customer).filter(models.Customer.cusid == cusid).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    db.delete(customer)
    db.commit()
    return {"status": "success", "message": "Customer deleted"}


@router.post("/bill")
def create_sale(payload: SaleBillPayload, db: Session = Depends(get_db)):
    if not payload.items:
        raise HTTPException(status_code=400, detail="At least one sale item is required")

    duplicate = db.query(models.SaleBill).filter(models.SaleBill.inv_no == payload.inv_no.strip()).first()
    if duplicate:
        raise HTTPException(status_code=400, detail="Invoice number already exists")

    customer = None
    if payload.cusid:
        customer = db.query(models.Customer).filter(models.Customer.cusid == payload.cusid).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")

    bank = _ensure_bank(db, payload.bank_id) if payload.bank_paid > 0 else None

    computed_total = _calculate_sale_total(payload.items)
    total_amount = round(payload.total_amount if payload.total_amount is not None else computed_total, 2)
    payment_total = round(payload.cash_paid + payload.bank_paid, 2)
    credit_balance = round(total_amount - payment_total, 2)

    if credit_balance < 0:
        raise HTTPException(status_code=400, detail="Paid amount cannot exceed total amount")

    token_code = _generate_hour_token(db)

    bill = models.SaleBill(
        inv_no=payload.inv_no.strip(),
        token_code=token_code,
        cusid=payload.cusid,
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
        product = db.query(models.Inventory).filter(models.Inventory.item_code == row.item_code).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Inventory item not found: {row.item_code}")
        if product.stock < row.qty:
            raise HTTPException(status_code=400, detail=f"Insufficient stock for {row.item_code}")

        line_total = round(row.total if row.total is not None else row.qty * row.unit_rate, 2)

        db.add(
            models.SaleItem(
                bill_id=bill.id,
                item_code=row.item_code,
                item_name=row.item_name or product.item_name,
                qty=row.qty,
                unit_rate=row.unit_rate,
                total=line_total,
            )
        )

        product.stock -= row.qty

    if customer and payload.is_credit_sale and credit_balance > 0:
        customer.balance += credit_balance

    if bank and payload.bank_paid > 0:
        bank.current_balance += payload.bank_paid

    db.commit()
    db.refresh(bill)

    return {
        "status": "success",
        "bill_id": bill.id,
        "token": bill.token_code,
        "credit_balance": bill.credit_balance,
        "is_credit_sale": payload.is_credit_sale,
    }


@router.get("/bill")
def list_sales(limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db)):
    return db.query(models.SaleBill).order_by(models.SaleBill.date.desc()).limit(limit).all()


@router.get("/bill/{bill_id}")
def get_sale(bill_id: int, db: Session = Depends(get_db)):
    bill = db.query(models.SaleBill).filter(models.SaleBill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Sale bill not found")

    items = db.query(models.SaleItem).filter(models.SaleItem.bill_id == bill.id).all()
    return {
        "bill": bill,
        "items": items,
    }


@router.get("/token/{token_code}")
def get_sale_by_token(token_code: str, db: Session = Depends(get_db)):
    bill = db.query(models.SaleBill).filter(models.SaleBill.token_code == token_code.strip()).order_by(models.SaleBill.id.desc()).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Invoice token not found")

    items = db.query(models.SaleItem).filter(models.SaleItem.bill_id == bill.id).all()
    return {"bill": bill, "items": items}


@router.get("/cash-counter/pending")
def cash_counter_pending(
    token: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    query = (
        db.query(models.SaleBill)
        .filter(models.SaleBill.credit_balance > 0)
        .filter(models.SaleBill.cusid.is_(None))
    )

    if token:
        query = query.filter(models.SaleBill.token_code.like(f"%{token.strip()}%"))

    bills = query.order_by(models.SaleBill.date.asc()).limit(limit).all()
    return bills


@router.post("/cash-counter/settle/{bill_id}")
def cash_counter_settle(bill_id: int, payload: CashCounterSettlePayload, db: Session = Depends(get_db)):
    bill = db.query(models.SaleBill).filter(models.SaleBill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Sale bill not found")

    if bill.credit_balance <= 0:
        raise HTTPException(status_code=400, detail="This bill is already settled")

    payment_mode = payload.payment_mode.upper()

    if payment_mode == "CREDIT":
        if bill.cusid:
            raise HTTPException(status_code=400, detail="Bill is already assigned to a credit customer")

        customer = _resolve_or_create_customer(
            db,
            payload.cusid,
            payload.customer_name,
            payload.customer_phone,
            payload.customer_gst,
        )

        if bill.cusid and bill.cusid != customer.cusid:
            old_customer = db.query(models.Customer).filter(models.Customer.cusid == bill.cusid).first()
            if old_customer:
                old_customer.balance -= bill.credit_balance

        bill.cusid = customer.cusid
        customer.balance += bill.credit_balance

        db.commit()
        return {
            "status": "success",
            "message": "Bill moved to customer credit",
            "bill_id": bill.id,
            "token": bill.token_code,
            "customer": customer.cusid,
            "remaining": bill.credit_balance,
        }

    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be greater than 0")

    settle_amount = round(min(payload.amount, bill.credit_balance), 2)

    if payment_mode == "CASH":
        bill.cash_paid += settle_amount
    elif payment_mode in {"UPI", "BANK"}:
        bill.bank_paid += settle_amount
        if payload.bank_id:
            bank = _ensure_bank(db, payload.bank_id)
            bank.current_balance += settle_amount
    else:
        raise HTTPException(status_code=400, detail="Unsupported payment mode")

    bill.credit_balance = round(bill.credit_balance - settle_amount, 2)

    if bill.cusid:
        customer = db.query(models.Customer).filter(models.Customer.cusid == bill.cusid).first()
        if customer:
            customer.balance = round(max(customer.balance - settle_amount, 0), 2)

    db.commit()
    db.refresh(bill)

    return {
        "status": "success",
        "message": "Payment settled",
        "bill_id": bill.id,
        "token": bill.token_code,
        "paid": settle_amount,
        "remaining": bill.credit_balance,
    }


@router.post("/cash-counter/credit-by-token")
def cash_counter_credit_by_token(payload: CashCounterCreditPayload, db: Session = Depends(get_db)):
    bill = (
        db.query(models.SaleBill)
        .filter(models.SaleBill.token_code == payload.token_code.strip())
        .order_by(models.SaleBill.id.desc())
        .first()
    )
    if not bill:
        raise HTTPException(status_code=404, detail="Invoice token not found")

    if bill.credit_balance <= 0:
        raise HTTPException(status_code=400, detail="This bill is already settled")

    customer = _resolve_or_create_customer(
        db,
        payload.cusid,
        payload.customer_name,
        payload.customer_phone,
        payload.customer_gst,
    )

    if bill.cusid and bill.cusid != customer.cusid:
        old_customer = db.query(models.Customer).filter(models.Customer.cusid == bill.cusid).first()
        if old_customer:
            old_customer.balance -= bill.credit_balance

    bill.cusid = customer.cusid
    customer.balance += bill.credit_balance

    db.commit()
    return {
        "status": "success",
        "message": "Bill converted to customer credit",
        "bill_id": bill.id,
        "token": bill.token_code,
        "customer": customer.cusid,
        "remaining": bill.credit_balance,
    }


@router.delete("/bill/{bill_id}")
def delete_sale(bill_id: int, db: Session = Depends(get_db)):
    bill = db.query(models.SaleBill).filter(models.SaleBill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Sale bill not found")

    items = db.query(models.SaleItem).filter(models.SaleItem.bill_id == bill.id).all()
    for row in items:
        product = db.query(models.Inventory).filter(models.Inventory.item_code == row.item_code).first()
        if product:
            product.stock += row.qty

    customer = db.query(models.Customer).filter(models.Customer.cusid == bill.cusid).first() if bill.cusid else None
    if customer and bill.credit_balance > 0:
        customer.balance -= bill.credit_balance

    bank = db.query(models.Bank).filter(models.Bank.id == bill.bank_id).first() if bill.bank_id else None
    if bank and bill.bank_paid > 0:
        bank.current_balance -= bill.bank_paid

    db.query(models.SaleItem).filter(models.SaleItem.bill_id == bill.id).delete()
    db.delete(bill)
    db.commit()

    return {"status": "success", "message": "Sale deleted and stock reverted"}


@router.post("/return")
def sale_return(payload: SaleReturnPayload, db: Session = Depends(get_db)):
    if not payload.items:
        raise HTTPException(status_code=400, detail="At least one return item is required")

    return_total = payload.return_total
    if return_total is None:
        return_total = round(
            sum((item.total if item.total is not None else item.qty * item.unit_rate) for item in payload.items),
            2,
        )

    for row in payload.items:
        product = db.query(models.Inventory).filter(models.Inventory.item_code == row.item_code).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Inventory item not found: {row.item_code}")
        product.stock += row.qty

    customer_balance = None
    if payload.cusid:
        customer = db.query(models.Customer).filter(models.Customer.cusid == payload.cusid).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")
        customer.balance -= return_total
        customer_balance = customer.balance

    db.commit()
    return {
        "status": "success",
        "message": "Sale return processed",
        "customer_balance": customer_balance,
    }


@router.get("/summary")
def sales_summary(db: Session = Depends(get_db)):
    sales_total = db.query(func.coalesce(func.sum(models.SaleBill.total_amount), 0.0)).scalar() or 0.0
    bill_count = db.query(func.count(models.SaleBill.id)).scalar() or 0
    credit_outstanding = db.query(func.coalesce(func.sum(models.Customer.balance), 0.0)).scalar() or 0.0
    pending_cash_counter = (
        db.query(func.count(models.SaleBill.id))
        .filter(models.SaleBill.credit_balance > 0)
        .filter(models.SaleBill.cusid.is_(None))
        .scalar()
        or 0
    )

    pending_cash_amount = (
        db.query(func.coalesce(func.sum(models.SaleBill.credit_balance), 0.0))
        .filter(models.SaleBill.credit_balance > 0)
        .filter(models.SaleBill.cusid.is_(None))
        .scalar()
        or 0.0
    )

    return {
        "sales_total": round(float(sales_total), 2),
        "bill_count": int(bill_count),
        "credit_outstanding": round(float(credit_outstanding), 2),
        "pending_cash_counter_bills": int(pending_cash_counter),
        "pending_cash_counter_amount": round(float(pending_cash_amount), 2),
    }
