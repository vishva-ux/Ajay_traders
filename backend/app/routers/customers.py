from decimal import Decimal
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Customer, Invoice
from app.schemas import CustomerCreate, CustomerOut, CustomerSummaryOut, CustomerUpdate

router = APIRouter(prefix="/api/customers", tags=["customers"])


@router.get("", response_model=list[CustomerSummaryOut])
def list_customers(search: str | None = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(Customer)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter((Customer.name.ilike(term)) | (Customer.phone.ilike(term)))
    customers = query.order_by(Customer.name.asc()).all()

    stats_rows = (
        db.query(
            Invoice.customer_id,
            func.count(Invoice.id).label("cnt"),
            func.coalesce(func.sum(Invoice.grand_total), 0).label("total"),
        )
        .filter(Invoice.customer_id.isnot(None))
        .group_by(Invoice.customer_id)
        .all()
    )
    stats_map = {row.customer_id: (int(row.cnt), Decimal(str(row.total))) for row in stats_rows}

    result = []
    for cust in customers:
        cnt, total = stats_map.get(cust.id, (0, Decimal("0.00")))
        result.append(
            CustomerSummaryOut(
                id=cust.id,
                name=cust.name,
                phone=cust.phone,
                address=cust.address,
                created_at=cust.created_at,
                updated_at=cust.updated_at,
                invoice_count=cnt,
                total_purchases=total,
            )
        )
    return result


@router.post("", response_model=CustomerOut, status_code=status.HTTP_201_CREATED)
def create_customer(payload: CustomerCreate, db: Session = Depends(get_db)):
    if payload.id:
        existing = db.query(Customer).filter(Customer.id == payload.id).first()
        if existing:
            existing.name = payload.name.strip()
            existing.phone = payload.phone
            existing.address = payload.address
            db.commit()
            db.refresh(existing)
            return existing

    customer = Customer(
        id=payload.id or str(uuid.uuid4()),
        name=payload.name.strip(),
        phone=payload.phone,
        address=payload.address,
    )
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


@router.put("/{customer_id}", response_model=CustomerOut)
def update_customer(customer_id: str, payload: CustomerUpdate, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(customer, k, v)
    db.commit()
    db.refresh(customer)
    return customer
