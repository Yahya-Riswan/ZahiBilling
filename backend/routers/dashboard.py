from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary")
def dashboard_summary(low_stock_limit: int = Query(default=10, ge=1, le=100), db: Session = Depends(get_db)):
    today = date.today()

    today_sales = (
        db.query(func.coalesce(func.sum(models.SaleBill.total_amount), 0.0))
        .filter(func.date(models.SaleBill.date) == today)
        .scalar()
        or 0.0
    )
    today_purchase = (
        db.query(func.coalesce(func.sum(models.PurchaseBill.total_amount), 0.0))
        .filter(func.date(models.PurchaseBill.date) == today)
        .scalar()
        or 0.0
    )

    sale_count = (
        db.query(func.count(models.SaleBill.id))
        .filter(func.date(models.SaleBill.date) == today)
        .scalar()
        or 0
    )
    purchase_count = (
        db.query(func.count(models.PurchaseBill.id))
        .filter(func.date(models.PurchaseBill.date) == today)
        .scalar()
        or 0
    )

    receivable = db.query(func.coalesce(func.sum(models.Customer.balance), 0.0)).scalar() or 0.0
    payable = db.query(func.coalesce(func.sum(models.Supplier.balance), 0.0)).scalar() or 0.0

    pending_cash_counter_bills = (
        db.query(func.count(models.SaleBill.id))
        .filter(models.SaleBill.credit_balance > 0)
        .filter(models.SaleBill.cusid.is_(None))
        .scalar()
        or 0
    )
    pending_cash_counter_amount = (
        db.query(func.coalesce(func.sum(models.SaleBill.credit_balance), 0.0))
        .filter(models.SaleBill.credit_balance > 0)
        .filter(models.SaleBill.cusid.is_(None))
        .scalar()
        or 0.0
    )

    low_stock = (
        db.query(models.Inventory)
        .filter(models.Inventory.stock <= models.Inventory.min_stock_alert)
        .order_by(models.Inventory.stock.asc())
        .limit(low_stock_limit)
        .all()
    )

    top_selling = (
        db.query(
            models.SaleItem.item_code,
            models.SaleItem.item_name,
            func.sum(models.SaleItem.qty).label("qty"),
            func.sum(models.SaleItem.total).label("amount"),
        )
        .join(models.SaleBill, models.SaleBill.id == models.SaleItem.bill_id)
        .filter(func.date(models.SaleBill.date) == today)
        .group_by(models.SaleItem.item_code, models.SaleItem.item_name)
        .order_by(func.sum(models.SaleItem.qty).desc())
        .limit(5)
        .all()
    )

    return {
        "today": str(today),
        "today_sales": round(float(today_sales), 2),
        "today_purchase": round(float(today_purchase), 2),
        "today_sale_bills": int(sale_count),
        "today_purchase_bills": int(purchase_count),
        "accounts_receivable": round(float(receivable), 2),
        "accounts_payable": round(float(payable), 2),
        "pending_cash_counter_bills": int(pending_cash_counter_bills),
        "pending_cash_counter_amount": round(float(pending_cash_counter_amount), 2),
        "low_stock": low_stock,
        "top_selling": [
            {
                "item_code": row.item_code,
                "item_name": row.item_name,
                "qty": round(float(row.qty or 0.0), 2),
                "amount": round(float(row.amount or 0.0), 2),
            }
            for row in top_selling
        ],
    }
