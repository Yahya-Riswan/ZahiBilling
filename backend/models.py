import datetime

from sqlalchemy import Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password = Column(String, nullable=False)
    role = Column(String, default="STAFF")


class Tax(Base):
    __tablename__ = "taxes"

    txid = Column(Integer, primary_key=True, index=True)
    tx_des = Column(String, nullable=False)
    tx = Column(Float, default=0.0)


class Bank(Base):
    __tablename__ = "banks"

    id = Column(Integer, primary_key=True, index=True)
    bank_name = Column(String, unique=True, nullable=False)
    account_no = Column(String, nullable=True)
    ifsc = Column(String, nullable=True)
    current_balance = Column(Float, default=0.0)


class Supplier(Base):
    __tablename__ = "suppliers"

    supid = Column(String, primary_key=True, index=True)
    suplier = Column(String, index=True, nullable=False)
    company = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    address1 = Column(Text, nullable=True)
    address2 = Column(Text, nullable=True)
    address3 = Column(Text, nullable=True)
    gst = Column(String, nullable=True)
    balance = Column(Float, default=0.0)
    credit_limit = Column(Float, default=0.0)


class Customer(Base):
    __tablename__ = "customers"

    cusid = Column(String, primary_key=True, index=True)
    custome = Column(String, index=True, nullable=False)
    company = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    address1 = Column(Text, nullable=True)
    address2 = Column(Text, nullable=True)
    address3 = Column(Text, nullable=True)
    gst = Column(String, nullable=True)
    balance = Column(Float, default=0.0)
    credit_limit = Column(Float, default=0.0)


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    subcategories = relationship(
        "SubCategory",
        back_populates="parent_category",
        cascade="all, delete-orphan",
    )


class SubCategory(Base):
    __tablename__ = "subcategories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=False)

    parent_category = relationship("Category", back_populates="subcategories")


class Inventory(Base):
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, index=True)
    item_code = Column(String, unique=True, index=True, nullable=False)
    item_name = Column(String, index=True, nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    subcategory_id = Column(Integer, ForeignKey("subcategories.id"), nullable=True)
    brand = Column(String, nullable=True)
    unit = Column(String, default="PCS")
    tax = Column(Float, default=0.0)

    price = Column(Float, default=0.0)
    net_price = Column(Float, default=0.0)
    retial_prcie = Column(Float, default=0.0)
    wholsale_price = Column(Float, default=0.0)
    case_price = Column(Float, default=0.0)
    wholsale_pcs = Column(Integer, default=1)

    case_pcs = Column(Integer, default=1)
    stock = Column(Float, default=0.0)
    stock_nos = Column(Float, default=0.0)
    min_stock_alert = Column(Float, default=0.0)
    batch = Column(String, nullable=True)
    exp_date = Column(String, nullable=True)

    unit2 = Column(String, nullable=True)
    unit2_value = Column(Float, nullable=True)
    unit2_price = Column(Float, nullable=True)
    unit3 = Column(String, nullable=True)
    unit3_value = Column(Float, nullable=True)
    unit3_price = Column(Float, nullable=True)
    unit4 = Column(String, nullable=True)
    unit4_value = Column(Float, nullable=True)
    unit4_price = Column(Float, nullable=True)

    category = relationship("Category")
    subcategory = relationship("SubCategory")


class SaleBill(Base):
    __tablename__ = "sale_bills"

    id = Column(Integer, primary_key=True, index=True)
    inv_no = Column(String, unique=True, index=True, nullable=False)
    token_code = Column(String(4), nullable=True)
    cusid = Column(String, ForeignKey("customers.cusid"), nullable=True)
    date = Column(DateTime, default=datetime.datetime.utcnow)
    staff_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    staff_name = Column(String, nullable=True)

    total_amount = Column(Float, default=0.0)
    cash_paid = Column(Float, default=0.0)
    bank_paid = Column(Float, default=0.0)
    bank_id = Column(Integer, ForeignKey("banks.id"), nullable=True)
    credit_balance = Column(Float, default=0.0)

    items = relationship("SaleItem", back_populates="bill", cascade="all, delete-orphan")


class SaleItem(Base):
    __tablename__ = "sale_items"

    id = Column(Integer, primary_key=True, index=True)
    bill_id = Column(Integer, ForeignKey("sale_bills.id"), nullable=False)
    item_code = Column(String, nullable=False)
    item_name = Column(String, nullable=False)
    qty = Column(Float, nullable=False)
    unit_rate = Column(Float, nullable=False)
    total = Column(Float, nullable=False)

    bill = relationship("SaleBill", back_populates="items")


class PurchaseBill(Base):
    __tablename__ = "purchase_bills"

    id = Column(Integer, primary_key=True, index=True)
    bill_no = Column(String, index=True, nullable=False)
    token_code = Column(String(4), nullable=True)
    supid = Column(String, ForeignKey("suppliers.supid"), nullable=False)
    date = Column(DateTime, default=datetime.datetime.utcnow)
    staff_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    staff_name = Column(String, nullable=True)

    total_amount = Column(Float, default=0.0)
    cash_paid = Column(Float, default=0.0)
    bank_paid = Column(Float, default=0.0)
    bank_id = Column(Integer, ForeignKey("banks.id"), nullable=True)
    credit_balance = Column(Float, default=0.0)

    items = relationship("PurchaseItem", back_populates="bill", cascade="all, delete-orphan")


class PurchaseItem(Base):
    __tablename__ = "purchase_items"

    id = Column(Integer, primary_key=True, index=True)
    bill_id = Column(Integer, ForeignKey("purchase_bills.id"), nullable=False)
    item_code = Column(String, nullable=False)
    qty = Column(Float, nullable=False)
    rate = Column(Float, nullable=False)
    total = Column(Float, nullable=False)

    bill = relationship("PurchaseBill", back_populates="items")


class StockConversion(Base):
    __tablename__ = "stock_conversions"

    id = Column(Integer, primary_key=True, index=True)
    item_code = Column(String, ForeignKey("inventory.item_code"), nullable=False)
    from_unit = Column(String, nullable=False)
    to_unit = Column(String, nullable=False)
    bulk_qty_removed = Column(Float, nullable=False)
    loose_qty_added = Column(Float, nullable=False)
    staff_name = Column(String, nullable=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)


class Attendance(Base):
    __tablename__ = "attendance"

    id = Column(Integer, primary_key=True, index=True)
    staff_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    staff_name = Column(String, nullable=False)
    date = Column(Date, default=datetime.date.today)

    check_in = Column(DateTime, nullable=True)
    check_out = Column(DateTime, nullable=True)

    status = Column(String, default="PRESENT")
    work_hours = Column(Float, default=0.0)


class ExpenseCategory(Base):
    __tablename__ = "expense_categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, default=datetime.date.today)

    category_id = Column(Integer, ForeignKey("expense_categories.id"), nullable=False)
    amount = Column(Float, nullable=False)
    description = Column(String, nullable=True)

    payment_mode = Column(String, nullable=False)
    bank_id = Column(Integer, ForeignKey("banks.id"), nullable=True)

    staff_name = Column(String, nullable=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)


class CreditNote(Base):
    __tablename__ = "credit_notes"

    id = Column(Integer, primary_key=True, index=True)
    note_no = Column(String, unique=True, nullable=False)
    cusid = Column(String, ForeignKey("customers.cusid"), nullable=False)
    amount = Column(Float, nullable=False)
    reason = Column(String, nullable=True)
    staff_name = Column(String, nullable=True)
    date = Column(Date, default=datetime.date.today)


class DebitNote(Base):
    __tablename__ = "debit_notes"

    id = Column(Integer, primary_key=True, index=True)
    note_no = Column(String, unique=True, nullable=False)
    supid = Column(String, ForeignKey("suppliers.supid"), nullable=False)
    amount = Column(Float, nullable=False)
    reason = Column(String, nullable=True)
    staff_name = Column(String, nullable=True)
    date = Column(Date, default=datetime.date.today)


class Receipt(Base):
    __tablename__ = "receipts"

    id = Column(Integer, primary_key=True, index=True)
    receipt_no = Column(String, unique=True, nullable=False)
    cusid = Column(String, ForeignKey("customers.cusid"), nullable=False)
    amount_received = Column(Float, nullable=False)
    payment_mode = Column(String, nullable=False)
    bank_id = Column(Integer, ForeignKey("banks.id"), nullable=True)
    staff_name = Column(String, nullable=True)
    date = Column(Date, default=datetime.date.today)


class ComboItem(Base):
    __tablename__ = "combo_items"

    id = Column(Integer, primary_key=True, index=True)
    parent_item_code = Column(String, ForeignKey("inventory.item_code"), nullable=False)
    component_item_code = Column(String, ForeignKey("inventory.item_code"), nullable=False)
    quantity = Column(Float, default=1.0)


class CompanyProfile(Base):
    __tablename__ = "company_profile"

    id = Column(Integer, primary_key=True, index=True)
    business_name = Column(String, nullable=False)
    legal_name = Column(String, nullable=True)
    gstin = Column(String, nullable=True)
    pan = Column(String, nullable=True)
    address1 = Column(String, nullable=True)
    address2 = Column(String, nullable=True)
    city = Column(String, nullable=True)
    state = Column(String, nullable=True)
    pincode = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    email = Column(String, nullable=True)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)


class AppSetting(Base):
    __tablename__ = "app_settings"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String, unique=True, nullable=False)
    value = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
