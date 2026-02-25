from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/inventory", tags=["Inventory"])


class InventoryUpsert(BaseModel):
    item_code: str = Field(min_length=1, max_length=50)
    item_name: str = Field(min_length=1, max_length=200)
    category_id: int | None = None
    subcategory_id: int | None = None
    brand: str | None = ""
    unit: str = "PCS"
    tax: float = 0.0
    price: float = 0.0
    net_price: float = 0.0
    retial_prcie: float = 0.0
    wholsale_price: float = 0.0
    case_price: float = 0.0
    wholsale_pcs: int = 1
    case_pcs: int = 1
    stock: float = 0.0
    stock_nos: float = 0.0
    min_stock_alert: float = 0.0
    batch: str | None = ""
    exp_date: str | None = ""
    unit2: str | None = ""
    unit2_value: float | None = None
    unit2_price: float | None = None
    unit3: str | None = ""
    unit3_value: float | None = None
    unit3_price: float | None = None
    unit4: str | None = ""
    unit4_value: float | None = None
    unit4_price: float | None = None


class StockConvertRequest(BaseModel):
    item_code: str
    from_unit: str
    to_unit: str
    qty: float = Field(gt=0)
    staff_name: str | None = None


@router.get("/last-code")
def get_last_code(db: Session = Depends(get_db)):
    last_item = db.query(models.Inventory).order_by(models.Inventory.id.desc()).first()
    if not last_item:
        return {"last_code": "1000"}
    return {"last_code": last_item.item_code}


@router.get("/alerts/low-stock")
def get_low_stock(db: Session = Depends(get_db)):
    return (
        db.query(models.Inventory)
        .filter(models.Inventory.stock <= models.Inventory.min_stock_alert)
        .order_by(models.Inventory.stock.asc())
        .all()
    )


@router.get("/lookup")
def lookup_items(query: str = Query(default="", min_length=0), db: Session = Depends(get_db)):
    normalized = query.strip()
    q = db.query(models.Inventory)
    if normalized:
        term = f"%{normalized}%"
        q = q.filter(
            or_(
                models.Inventory.item_code.ilike(term),
                models.Inventory.item_name.ilike(term),
                models.Inventory.brand.ilike(term),
            )
        )
    return q.order_by(models.Inventory.item_name.asc()).limit(100).all()


@router.get("/")
def get_all_inventory(
    q: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
    db: Session = Depends(get_db),
):
    query = db.query(models.Inventory)
    if q:
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                models.Inventory.item_code.ilike(term),
                models.Inventory.item_name.ilike(term),
                models.Inventory.brand.ilike(term),
            )
        )
    return query.order_by(models.Inventory.item_name.asc()).limit(limit).all()


@router.get("/{item_code}")
def get_inventory_item(item_code: str, db: Session = Depends(get_db)):
    item = db.query(models.Inventory).filter(models.Inventory.item_code == item_code).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


@router.post("/")
def create_inventory_item(payload: InventoryUpsert, db: Session = Depends(get_db)):
    item_code = payload.item_code.strip().upper()
    exists = db.query(models.Inventory).filter(models.Inventory.item_code == item_code).first()
    if exists:
        raise HTTPException(status_code=400, detail="Item code already exists")

    new_item = models.Inventory(**payload.model_dump())
    new_item.item_code = item_code
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return new_item


@router.put("/{item_code}")
def update_inventory_item(item_code: str, payload: InventoryUpsert, db: Session = Depends(get_db)):
    item = db.query(models.Inventory).filter(models.Inventory.item_code == item_code).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    new_code = payload.item_code.strip().upper()
    if new_code != item_code:
        duplicate = db.query(models.Inventory).filter(models.Inventory.item_code == new_code).first()
        if duplicate:
            raise HTTPException(status_code=400, detail="Another item already uses this code")

    for key, value in payload.model_dump().items():
        setattr(item, key, value)
    item.item_code = new_code

    db.commit()
    db.refresh(item)
    return item


@router.delete("/{item_code}")
def delete_inventory_item(item_code: str, db: Session = Depends(get_db)):
    item = db.query(models.Inventory).filter(models.Inventory.item_code == item_code).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    db.delete(item)
    db.commit()
    return {"status": "success", "message": "Item deleted"}


@router.post("/convert-stock")
def convert_stock(payload: StockConvertRequest, db: Session = Depends(get_db)):
    product = db.query(models.Inventory).filter(models.Inventory.item_code == payload.item_code).first()
    if not product:
        raise HTTPException(status_code=404, detail="Item not found")

    conversion_factor = None

    if payload.from_unit.upper() == (product.unit or "").upper() and payload.to_unit.upper() == (product.unit2 or "").upper():
        conversion_factor = product.unit2_value

    if conversion_factor is None or conversion_factor <= 0:
        conversion_factor = product.case_pcs or 1

    if product.stock < payload.qty:
        raise HTTPException(status_code=400, detail="Insufficient stock in source unit")

    added_qty = payload.qty * conversion_factor
    product.stock -= payload.qty
    product.stock_nos += added_qty

    log = models.StockConversion(
        item_code=product.item_code,
        from_unit=payload.from_unit.upper(),
        to_unit=payload.to_unit.upper(),
        bulk_qty_removed=payload.qty,
        loose_qty_added=added_qty,
        staff_name=(payload.staff_name or "SYSTEM").strip().upper(),
    )

    db.add(log)
    db.commit()

    return {
        "status": "success",
        "message": f"Converted {payload.qty} {payload.from_unit} into {added_qty} {payload.to_unit}",
        "item_code": product.item_code,
        "stock": product.stock,
        "stock_nos": product.stock_nos,
    }
