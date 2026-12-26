from decimal import Decimal
import httpx
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Invoice, NotificationEvent


def format_inr(value: Decimal | float | int) -> str:
    amount = Decimal(str(value)).quantize(Decimal("0.01"))
    sign = "-" if amount < 0 else ""
    abs_str = f"{abs(amount):.2f}"
    integer_part, decimal_part = abs_str.split(".")
    if len(integer_part) > 3:
        last_three = integer_part[-3:]
        rest = integer_part[:-3]
        groups = []
        while len(rest) > 2:
            groups.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.append(rest)
        integer_part = ",".join(reversed(groups)) + "," + last_three
    if decimal_part == "00":
        return f"{sign}₹{integer_part}"
    return f"{sign}₹{integer_part}.{decimal_part}"


def _send_webhook(payload: dict) -> tuple[bool, str | None]:
    settings = get_settings()
    url = (settings.DISCORD_WEBHOOK_URL or "").strip()
    if not url:
        return False, "DISCORD_WEBHOOK_URL not configured"
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(url, json=payload)
            if 200 <= resp.status_code < 300:
                return True, None
            return False, f"HTTP {resp.status_code}: {resp.text[:200]}"
    except Exception as exc:
        return False, str(exc)


def _record_and_send(db: Session, event_type: str, reference_id: str, payload: dict) -> bool:
    existing = (
        db.query(NotificationEvent)
        .filter(NotificationEvent.event_type == event_type, NotificationEvent.reference_id == reference_id)
        .first()
    )
    if existing:
        return False

    ok, err = _send_webhook(payload)
    event = NotificationEvent(
        event_type=event_type,
        reference_id=reference_id,
        status="sent" if ok else "failed",
        error_message=err,
    )
    try:
        db.add(event)
        db.commit()
    except IntegrityError:
        db.rollback()
        return False
    return ok


def send_invoice_notification(db: Session, invoice: Invoice) -> bool:
    date_str = invoice.invoice_date.strftime("%d-%m-%Y %I:%M %p")
    gst_rate_str = f"{Decimal(str(invoice.gst_rate)).normalize():f}%"
    if invoice.tax_type == "IGST":
        tax_lines = f"GST: {gst_rate_str}\nIGST: {format_inr(invoice.igst_amount)}"
    else:
        half = (Decimal(str(invoice.gst_rate)) / Decimal("2")).normalize()
        tax_lines = (
            f"GST: {gst_rate_str}\n"
            f"CGST ({half:f}%): {format_inr(invoice.cgst_amount)}\n"
            f"SGST ({half:f}%): {format_inr(invoice.sgst_amount)}"
        )

    description = (
        f"**Invoice Number:** {invoice.invoice_number}\n"
        f"**Date:** {date_str}\n"
        f"**Customer:** {invoice.customer_name}\n\n"
        f"**Subtotal:** {format_inr(invoice.subtotal)}\n"
        f"{tax_lines}\n\n"
        f"**GRAND TOTAL:** {format_inr(invoice.grand_total)}\n\n"
        f"**Status:** Successfully Generated"
    )
    payload = {
        "username": "Ajay Traders Billing",
        "embeds": [
            {
                "title": "AJAY TRADERS – NEW INVOICE",
                "description": description,
                "color": 1321813,  # #142B55
            }
        ],
    }
    return _record_and_send(db, "new_invoice", invoice.client_invoice_id, payload)


def send_sales_summary_notification(
    db: Session,
    period_label: str,
    reference_id: str,
    invoice_count: int,
    total_sales: Decimal,
) -> bool:
    payload = {
        "username": "Ajay Traders Billing",
        "embeds": [
            {
                "title": f"AJAY TRADERS – {period_label.upper()} SALES SUMMARY",
                "description": (
                    f"**Period:** {period_label}\n"
                    f"**Total Invoices:** {invoice_count}\n"
                    f"**Total Sales:** {format_inr(total_sales)}"
                ),
                "color": 2450411,  # #2563EB
            }
        ],
    }
    return _record_and_send(db, f"{period_label.lower()}_summary", reference_id, payload)


def send_sync_failure_alert(db: Session, reference_id: str, error_message: str) -> bool:
    payload = {
        "username": "Ajay Traders Billing",
        "embeds": [
            {
                "title": "AJAY TRADERS – SYNC FAILURE ALERT",
                "description": (
                    f"**Reference:** {reference_id}\n"
                    f"**Error:** {error_message[:500]}"
                ),
                "color": 14431557,  # Red alert
            }
        ],
    }
    return _record_and_send(db, "sync_failure", reference_id, payload)
