from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

import models
from database import SessionLocal, engine
from routers import accounts, attendance, auth, dashboard, expense, inventory, purchase, reports, sales, setup, suppliers

app = FastAPI(title="Zahi Billing API", version="2.0.0")
models.Base.metadata.create_all(bind=engine)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def seed_defaults():
    db: Session = SessionLocal()
    try:
        admin = db.query(models.User).filter(models.User.username == "ADMIN").first()
        if not admin:
            db.add(models.User(username="ADMIN", password="1234", role="ADMIN"))

        if db.query(models.Tax).count() == 0:
            defaults = [
                models.Tax(tx_des="NON_TAXABLE", tx=0),
                models.Tax(tx_des="5%", tx=5),
                models.Tax(tx_des="12%", tx=12),
                models.Tax(tx_des="18%", tx=18),
                models.Tax(tx_des="28%", tx=28),
            ]
            db.add_all(defaults)

        db.commit()
    finally:
        db.close()


app.include_router(auth.router)
app.include_router(inventory.router)
app.include_router(suppliers.router)
app.include_router(purchase.router)
app.include_router(sales.router)
app.include_router(attendance.router)
app.include_router(setup.router)
app.include_router(expense.router)
app.include_router(accounts.router)
app.include_router(dashboard.router)
app.include_router(reports.router)


@app.get("/ping")
async def ping():
    return {"status": "online"}
