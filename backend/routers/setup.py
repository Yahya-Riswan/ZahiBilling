from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import models
from database import get_db

router = APIRouter(prefix="/setup", tags=["Setup"])


class BankPayload(BaseModel):
    bank_name: str = Field(min_length=1, max_length=120)
    account_no: str | None = ""
    ifsc: str | None = ""
    current_balance: float = 0.0


class TaxPayload(BaseModel):
    tx_des: str = Field(min_length=1, max_length=40)
    tx: float = Field(ge=0)


class CategoryPayload(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class SubCategoryPayload(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    category_id: int


class ComboComponentPayload(BaseModel):
    code: str
    qty: float = Field(gt=0)


class ComboPayload(BaseModel):
    parent_code: str
    items: List[ComboComponentPayload]


class CompanyProfilePayload(BaseModel):
    business_name: str = Field(min_length=1, max_length=150)
    legal_name: str | None = ""
    gstin: str | None = ""
    pan: str | None = ""
    address1: str | None = ""
    address2: str | None = ""
    city: str | None = ""
    state: str | None = ""
    pincode: str | None = ""
    phone: str | None = ""
    email: str | None = ""


@router.post("/banks")
def add_bank(payload: BankPayload, db: Session = Depends(get_db)):
    exists = db.query(models.Bank).filter(models.Bank.bank_name == payload.bank_name.strip()).first()
    if exists:
        raise HTTPException(status_code=400, detail="Bank name already exists")

    bank = models.Bank(**payload.model_dump())
    bank.bank_name = payload.bank_name.strip().upper()
    db.add(bank)
    db.commit()
    db.refresh(bank)
    return bank


@router.get("/banks")
def list_banks(db: Session = Depends(get_db)):
    return db.query(models.Bank).order_by(models.Bank.bank_name.asc()).all()


@router.put("/banks/{bank_id}")
def edit_bank(bank_id: int, payload: BankPayload, db: Session = Depends(get_db)):
    bank = db.query(models.Bank).filter(models.Bank.id == bank_id).first()
    if not bank:
        raise HTTPException(status_code=404, detail="Bank not found")

    duplicate = db.query(models.Bank).filter(models.Bank.bank_name == payload.bank_name.strip().upper(), models.Bank.id != bank_id).first()
    if duplicate:
        raise HTTPException(status_code=400, detail="Another bank already uses this name")

    for key, value in payload.model_dump().items():
        setattr(bank, key, value)
    bank.bank_name = payload.bank_name.strip().upper()

    db.commit()
    db.refresh(bank)
    return bank


@router.delete("/banks/{bank_id}")
def delete_bank(bank_id: int, db: Session = Depends(get_db)):
    bank = db.query(models.Bank).filter(models.Bank.id == bank_id).first()
    if not bank:
        raise HTTPException(status_code=404, detail="Bank not found")

    db.delete(bank)
    db.commit()
    return {"status": "success", "message": "Bank deleted"}


@router.get("/taxes")
def get_taxes(db: Session = Depends(get_db)):
    return db.query(models.Tax).order_by(models.Tax.tx.asc()).all()


@router.post("/taxes")
def add_tax(payload: TaxPayload, db: Session = Depends(get_db)):
    tax = models.Tax(**payload.model_dump())
    db.add(tax)
    db.commit()
    db.refresh(tax)
    return tax


@router.put("/taxes/{tax_id}")
def edit_tax(tax_id: int, payload: TaxPayload, db: Session = Depends(get_db)):
    tax = db.query(models.Tax).filter(models.Tax.txid == tax_id).first()
    if not tax:
        raise HTTPException(status_code=404, detail="Tax record not found")

    tax.tx_des = payload.tx_des
    tax.tx = payload.tx
    db.commit()
    db.refresh(tax)
    return tax


@router.delete("/taxes/{tax_id}")
def delete_tax(tax_id: int, db: Session = Depends(get_db)):
    tax = db.query(models.Tax).filter(models.Tax.txid == tax_id).first()
    if not tax:
        raise HTTPException(status_code=404, detail="Tax record not found")

    db.delete(tax)
    db.commit()
    return {"status": "success", "message": "Tax deleted"}


@router.post("/category")
def create_category(payload: CategoryPayload, db: Session = Depends(get_db)):
    name = payload.name.strip()
    exists = db.query(models.Category).filter(models.Category.name == name).first()
    if exists:
        raise HTTPException(status_code=400, detail="Category already exists")

    category = models.Category(name=name)
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@router.get("/category")
def list_categories(db: Session = Depends(get_db)):
    return db.query(models.Category).order_by(models.Category.name.asc()).all()


@router.put("/category/{category_id}")
def edit_category(category_id: int, payload: CategoryPayload, db: Session = Depends(get_db)):
    category = db.query(models.Category).filter(models.Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    category.name = payload.name.strip()
    db.commit()
    db.refresh(category)
    return category


@router.delete("/category/{category_id}")
def delete_category(category_id: int, db: Session = Depends(get_db)):
    category = db.query(models.Category).filter(models.Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    db.delete(category)
    db.commit()
    return {"status": "success", "message": "Category deleted"}


@router.post("/subcategory")
def create_subcategory(payload: SubCategoryPayload, db: Session = Depends(get_db)):
    category = db.query(models.Category).filter(models.Category.id == payload.category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    sub = models.SubCategory(name=payload.name.strip(), category_id=payload.category_id)
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return sub


@router.get("/subcategory/{category_id}")
def list_subcategories(category_id: int, db: Session = Depends(get_db)):
    return (
        db.query(models.SubCategory)
        .filter(models.SubCategory.category_id == category_id)
        .order_by(models.SubCategory.name.asc())
        .all()
    )


@router.put("/subcategory/{subcategory_id}")
def edit_subcategory(subcategory_id: int, payload: SubCategoryPayload, db: Session = Depends(get_db)):
    sub = db.query(models.SubCategory).filter(models.SubCategory.id == subcategory_id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Subcategory not found")

    category = db.query(models.Category).filter(models.Category.id == payload.category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    sub.name = payload.name.strip()
    sub.category_id = payload.category_id
    db.commit()
    db.refresh(sub)
    return sub


@router.delete("/subcategory/{subcategory_id}")
def delete_subcategory(subcategory_id: int, db: Session = Depends(get_db)):
    sub = db.query(models.SubCategory).filter(models.SubCategory.id == subcategory_id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Subcategory not found")

    db.delete(sub)
    db.commit()
    return {"status": "success", "message": "Subcategory deleted"}


@router.get("/items-by-category/{category_id}")
def get_items_by_category(category_id: int, db: Session = Depends(get_db)):
    return db.query(models.Inventory).filter(models.Inventory.category_id == category_id).all()


@router.get("/items-by-subcategory/{subcategory_id}")
def get_items_by_subcategory(subcategory_id: int, db: Session = Depends(get_db)):
    return db.query(models.Inventory).filter(models.Inventory.subcategory_id == subcategory_id).all()


@router.post("/combo")
def add_combo(payload: ComboPayload, db: Session = Depends(get_db)):
    parent = db.query(models.Inventory).filter(models.Inventory.item_code == payload.parent_code).first()
    if not parent:
        raise HTTPException(status_code=404, detail="Parent item not found")

    db.query(models.ComboItem).filter(models.ComboItem.parent_item_code == payload.parent_code).delete()

    for item in payload.items:
        component = db.query(models.Inventory).filter(models.Inventory.item_code == item.code).first()
        if not component:
            raise HTTPException(status_code=404, detail=f"Component item not found: {item.code}")

        db.add(
            models.ComboItem(
                parent_item_code=payload.parent_code,
                component_item_code=item.code,
                quantity=item.qty,
            )
        )

    db.commit()
    return {"status": "success", "message": "Combo saved"}


@router.get("/combo")
def list_all_combos(db: Session = Depends(get_db)):
    return db.query(models.ComboItem).order_by(models.ComboItem.parent_item_code.asc()).all()


@router.get("/combo/{parent_code}")
def get_combo(parent_code: str, db: Session = Depends(get_db)):
    items = db.query(models.ComboItem).filter(models.ComboItem.parent_item_code == parent_code).all()
    if not items:
        raise HTTPException(status_code=404, detail="Combo not found")
    return items


@router.delete("/combo/{parent_code}")
def delete_combo(parent_code: str, db: Session = Depends(get_db)):
    db.query(models.ComboItem).filter(models.ComboItem.parent_item_code == parent_code).delete()
    db.commit()
    return {"status": "success", "message": "Combo deleted"}


@router.get("/company")
def get_company_profile(db: Session = Depends(get_db)):
    profile = db.query(models.CompanyProfile).order_by(models.CompanyProfile.id.asc()).first()
    if not profile:
        return {
            "business_name": "",
            "legal_name": "",
            "gstin": "",
            "pan": "",
            "address1": "",
            "address2": "",
            "city": "",
            "state": "",
            "pincode": "",
            "phone": "",
            "email": "",
        }
    return profile


@router.put("/company")
def upsert_company_profile(payload: CompanyProfilePayload, db: Session = Depends(get_db)):
    profile = db.query(models.CompanyProfile).order_by(models.CompanyProfile.id.asc()).first()
    if not profile:
        profile = models.CompanyProfile(**payload.model_dump())
        db.add(profile)
    else:
        for key, value in payload.model_dump().items():
            setattr(profile, key, value)

    db.commit()
    db.refresh(profile)
    return profile
