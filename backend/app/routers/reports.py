from datetime import datetime, timedelta, timezone
from decimal import Decimal
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.auth import get_current_admin
from app.database import get_db
from app.models import AdminUser, Customer, Invoice, Product, SyncEvent
from app.schemas import DashboardSummary
from app.services.discord import send_sales_summary_notification

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/summary", response_model=DashboardSummary)
def get_summary(
    _: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    start_of_today = now.replace(hour=0, minute=0, second=0, microsecond=0)

    total_sales = db.query(func.coalesce(func.sum(Invoice.grand_total), 0)).scalar() or 0
    today_sales = (
        db.query(func.coalesce(func.sum(Invoice.grand_total), 0))
        .filter(Invoice.invoice_date >= start_of_today)
        .scalar()
        or 0
    )
    total_invoices = db.query(func.count(Invoice.id)).scalar() or 0
    total_customers = db.query(func.count(Customer.id)).scalar() or 0
    total_products = db.query(func.count(Product.id)).filter(Product.is_active.is_(True)).scalar() or 0
    synced_invoices = db.query(func.count(Invoice.id)).filter(Invoice.sync_status == "synced").scalar() or 0
    failed_sync_events = db.query(func.count(SyncEvent.id)).filter(SyncEvent.status == "failed").scalar() or 0

    return DashboardSummary(
        total_sales=Decimal(str(total_sales)),
        today_sales=Decimal(str(today_sales)),
        total_invoices=int(total_invoices),
        total_customers=int(total_customers),
        total_products=int(total_products),
        synced_invoices=int(synced_invoices),
        failed_sync_events=int(failed_sync_events),
    )


@router.get("/sales")
def get_sales_report(
    period: str = Query(default="daily", pattern="^(daily|weekly|monthly)$"),
    _: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    if period == "daily":
        since = now - timedelta(days=14)
    elif period == "weekly":
        since = now - timedelta(weeks=12)
    else:
        since = now - timedelta(days=365)

    invoices = (
        db.query(Invoice)
        .filter(Invoice.invoice_date >= since)
        .order_by(Invoice.invoice_date.asc())
        .all()
    )

    buckets: dict[str, dict] = {}
    for inv in invoices:
        dt = inv.invoice_date
        if period == "daily":
            key = dt.strftime("%Y-%m-%d")
        elif period == "weekly":
            iso = dt.isocalendar()
            key = f"{iso.year}-W{iso.week:02d}"
        else:
            key = dt.strftime("%Y-%m")
        if key not in buckets:
            buckets[key] = {"label": key, "total_sales": Decimal("0.00"), "invoice_count": 0}
        buckets[key]["total_sales"] += Decimal(str(inv.grand_total))
        buckets[key]["invoice_count"] += 1

    return [
        {
            "label": item["label"],
            "total_sales": float(item["total_sales"]),
            "invoice_count": item["invoice_count"],
        }
        for item in buckets.values()
    ]


@router.post("/discord-summary")
def trigger_discord_summary(
    period: str = Query(default="daily", pattern="^(daily|weekly)$"),
    _: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    if period == "daily":
        since = now.replace(hour=0, minute=0, second=0, microsecond=0)
        ref = now.strftime("%Y-%m-%d")
    else:
        since = now - timedelta(days=7)
        iso = now.isocalendar()
        ref = f"{iso.year}-W{iso.week:02d}"

    rows = db.query(Invoice).filter(Invoice.invoice_date >= since).all()
    total_sales = sum((Decimal(str(r.grand_total)) for r in rows), Decimal("0.00"))
    sent = send_sales_summary_notification(db, period, ref, len(rows), total_sales)
    return {"sent": sent, "period": period, "reference_id": ref, "invoice_count": len(rows), "total_sales": float(total_sales)}
