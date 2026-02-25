from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/reports", tags=["Reports & GST"])


def _month_start(value: date) -> date:
    return value.replace(day=1)


def _build_sales_rows(db: Session, start_date: date, end_date: date):
    rows = (
        db.query(
            models.Inventory.tax.label("tax_rate"),
            func.sum(models.SaleItem.total).label("taxable_value"),
            func.sum(models.SaleItem.total * (models.Inventory.tax / 100.0)).label("tax_amount"),
        )
        .join(models.Inventory, models.Inventory.item_code == models.SaleItem.item_code)
        .join(models.SaleBill, models.SaleBill.id == models.SaleItem.bill_id)
        .filter(func.date(models.SaleBill.date) >= start_date)
        .filter(func.date(models.SaleBill.date) <= end_date)
        .group_by(models.Inventory.tax)
        .order_by(models.Inventory.tax.asc())
        .all()
    )
    return rows


def _build_purchase_rows(db: Session, start_date: date, end_date: date):
    rows = (
        db.query(
            models.Inventory.tax.label("tax_rate"),
            func.sum(models.PurchaseItem.total).label("taxable_value"),
            func.sum(models.PurchaseItem.total * (models.Inventory.tax / 100.0)).label("tax_amount"),
        )
        .join(models.Inventory, models.Inventory.item_code == models.PurchaseItem.item_code)
        .join(models.PurchaseBill, models.PurchaseBill.id == models.PurchaseItem.bill_id)
        .filter(func.date(models.PurchaseBill.date) >= start_date)
        .filter(func.date(models.PurchaseBill.date) <= end_date)
        .group_by(models.Inventory.tax)
        .order_by(models.Inventory.tax.asc())
        .all()
    )
    return rows


def _serialize_rows(rows):
    payload = []
    for row in rows:
        rate = float(row.tax_rate or 0.0)
        taxable = float(row.taxable_value or 0.0)
        tax_amount = float(row.tax_amount or 0.0)
        payload.append(
            {
                "tax_rate": rate,
                "taxable_value": round(taxable, 2),
                "tax_amount": round(tax_amount, 2),
                "cgst": round(tax_amount / 2.0, 2),
                "sgst": round(tax_amount / 2.0, 2),
            }
        )
    return payload


@router.get("/gst/summary")
def gst_summary(
    from_date: date | None = Query(default=None),
    to_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
):
    today = date.today()
    start_date = from_date or _month_start(today)
    end_date = to_date or today

    sales_rows = _build_sales_rows(db, start_date, end_date)
    purchase_rows = _build_purchase_rows(db, start_date, end_date)

    outward_taxable = sum(float(row.taxable_value or 0.0) for row in sales_rows)
    outward_tax = sum(float(row.tax_amount or 0.0) for row in sales_rows)

    inward_taxable = sum(float(row.taxable_value or 0.0) for row in purchase_rows)
    input_tax_credit = sum(float(row.tax_amount or 0.0) for row in purchase_rows)

    net_tax_payable = outward_tax - input_tax_credit

    return {
        "period": {
            "from_date": str(start_date),
            "to_date": str(end_date),
        },
        "outward_supply": {
            "taxable_value": round(outward_taxable, 2),
            "tax_amount": round(outward_tax, 2),
        },
        "inward_supply": {
            "taxable_value": round(inward_taxable, 2),
            "input_tax_credit": round(input_tax_credit, 2),
        },
        "net_tax_payable": round(net_tax_payable, 2),
        "gstr1_rates": _serialize_rows(sales_rows),
        "gstr3b_itc_rates": _serialize_rows(purchase_rows),
    }


@router.get("/gst/gstr1")
def gstr1(
    from_date: date | None = Query(default=None),
    to_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
):
    today = date.today()
    start_date = from_date or _month_start(today)
    end_date = to_date or today

    sales_rows = _build_sales_rows(db, start_date, end_date)

    return {
        "form": "GSTR-1",
        "period": {"from_date": str(start_date), "to_date": str(end_date)},
        "rate_wise_outward": _serialize_rows(sales_rows),
        "total_taxable": round(sum(float(row.taxable_value or 0.0) for row in sales_rows), 2),
        "total_tax": round(sum(float(row.tax_amount or 0.0) for row in sales_rows), 2),
    }


@router.get("/gst/gstr3b")
def gstr3b(
    from_date: date | None = Query(default=None),
    to_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
):
    today = date.today()
    start_date = from_date or _month_start(today)
    end_date = to_date or today

    sales_rows = _build_sales_rows(db, start_date, end_date)
    purchase_rows = _build_purchase_rows(db, start_date, end_date)

    outward_taxable = sum(float(row.taxable_value or 0.0) for row in sales_rows)
    outward_tax = sum(float(row.tax_amount or 0.0) for row in sales_rows)
    itc = sum(float(row.tax_amount or 0.0) for row in purchase_rows)

    return {
        "form": "GSTR-3B",
        "period": {"from_date": str(start_date), "to_date": str(end_date)},
        "outward_taxable_value": round(outward_taxable, 2),
        "outward_tax": round(outward_tax, 2),
        "itc_available": round(itc, 2),
        "net_tax_payable": round(outward_tax - itc, 2),
    }
