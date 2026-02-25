import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/expenses", tags=["Expense Management"])


class ExpenseCategoryPayload(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class ExpensePayload(BaseModel):
    date: datetime.date | None = None
    category_id: int
    amount: float = Field(gt=0)
    description: str | None = ""
    payment_mode: str = Field(pattern="^(CASH|BANK)$")
    bank_id: int | None = None
    staff_name: str | None = None


@router.post("/category")
def create_expense_category(payload: ExpenseCategoryPayload, db: Session = Depends(get_db)):
    exists = db.query(models.ExpenseCategory).filter(models.ExpenseCategory.name == payload.name.strip()).first()
    if exists:
        raise HTTPException(status_code=400, detail="Category already exists")

    category = models.ExpenseCategory(name=payload.name.strip())
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@router.get("/category")
def list_expense_categories(db: Session = Depends(get_db)):
    return db.query(models.ExpenseCategory).order_by(models.ExpenseCategory.name.asc()).all()


@router.put("/category/{category_id}")
def update_expense_category(category_id: int, payload: ExpenseCategoryPayload, db: Session = Depends(get_db)):
    category = db.query(models.ExpenseCategory).filter(models.ExpenseCategory.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    category.name = payload.name.strip()
    db.commit()
    db.refresh(category)
    return category


@router.delete("/category/{category_id}")
def delete_expense_category(category_id: int, db: Session = Depends(get_db)):
    category = db.query(models.ExpenseCategory).filter(models.ExpenseCategory.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    linked = db.query(models.Expense).filter(models.Expense.category_id == category_id).first()
    if linked:
        raise HTTPException(status_code=400, detail="Cannot delete category with linked expenses")

    db.delete(category)
    db.commit()
    return {"status": "success", "message": "Category deleted"}


@router.post("/")
def add_expense(payload: ExpensePayload, db: Session = Depends(get_db)):
    category = db.query(models.ExpenseCategory).filter(models.ExpenseCategory.id == payload.category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Expense category not found")

    bank = None
    if payload.payment_mode == "BANK":
        if not payload.bank_id:
            raise HTTPException(status_code=400, detail="bank_id is required for BANK payments")
        bank = db.query(models.Bank).filter(models.Bank.id == payload.bank_id).first()
        if not bank:
            raise HTTPException(status_code=404, detail="Bank not found")
        bank.current_balance -= payload.amount

    expense = models.Expense(
        date=payload.date or datetime.date.today(),
        category_id=payload.category_id,
        amount=payload.amount,
        description=payload.description,
        payment_mode=payload.payment_mode,
        bank_id=payload.bank_id,
        staff_name=(payload.staff_name or "SYSTEM").strip().upper(),
    )

    db.add(expense)
    db.commit()
    db.refresh(expense)
    return expense


@router.get("/")
def list_expenses(limit: int = Query(default=200, ge=1, le=500), db: Session = Depends(get_db)):
    return db.query(models.Expense).order_by(models.Expense.date.desc(), models.Expense.id.desc()).limit(limit).all()


@router.get("/{expense_id}")
def get_one_expense(expense_id: int, db: Session = Depends(get_db)):
    expense = db.query(models.Expense).filter(models.Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    return expense


@router.put("/{expense_id}")
def update_expense(expense_id: int, payload: ExpensePayload, db: Session = Depends(get_db)):
    expense = db.query(models.Expense).filter(models.Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    if expense.payment_mode == "BANK" and expense.bank_id:
        old_bank = db.query(models.Bank).filter(models.Bank.id == expense.bank_id).first()
        if old_bank:
            old_bank.current_balance += expense.amount

    new_bank = None
    if payload.payment_mode == "BANK":
        if not payload.bank_id:
            raise HTTPException(status_code=400, detail="bank_id is required for BANK payments")
        new_bank = db.query(models.Bank).filter(models.Bank.id == payload.bank_id).first()
        if not new_bank:
            raise HTTPException(status_code=404, detail="Bank not found")
        new_bank.current_balance -= payload.amount

    expense.date = payload.date or expense.date
    expense.category_id = payload.category_id
    expense.amount = payload.amount
    expense.description = payload.description
    expense.payment_mode = payload.payment_mode
    expense.bank_id = payload.bank_id
    expense.staff_name = (payload.staff_name or expense.staff_name or "SYSTEM").strip().upper()

    db.commit()
    db.refresh(expense)
    return expense


@router.delete("/{expense_id}")
def delete_expense(expense_id: int, db: Session = Depends(get_db)):
    expense = db.query(models.Expense).filter(models.Expense.id == expense_id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    if expense.payment_mode == "BANK" and expense.bank_id:
        bank = db.query(models.Bank).filter(models.Bank.id == expense.bank_id).first()
        if bank:
            bank.current_balance += expense.amount

    db.delete(expense)
    db.commit()
    return {"status": "success", "message": "Expense deleted"}
