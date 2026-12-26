from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import BusinessSetting, Customer, Invoice, InvoiceItem, SyncEvent
from app.schemas import InvoiceCreate, InvoiceOut
from app.services.discord import send_invoice_notification, send_sync_failure_alert
from app.services.pdf import generate_invoice_pdf

router = APIRouter(prefix="/api/invoices", tags=["invoices"])


def persist_invoice_idempotent(db: Session, payload: InvoiceCreate) -> tuple[Invoice, str]:
    existing = (
        db.query(Invoice)
        .options(joinedload(Invoice.items))
        .filter(
            (Invoice.client_invoice_id == payload.client_invoice_id)
            | (Invoice.invoice_number == payload.invoice_number)
        )
        .first()
    )
    if existing:
        return existing, "already_synced"

    customer_id = payload.customer_id
    if customer_id:
        cust = db.query(Customer).filter(Customer.id == customer_id).first()
        if not cust:
            cust = Customer(
                id=customer_id,
                name=payload.customer_name,
                phone=payload.customer_phone,
                address=payload.customer_address,
            )
            db.add(cust)
            db.flush()

    invoice = Invoice(
        client_invoice_id=payload.client_invoice_id,
        invoice_number=payload.invoice_number,
        invoice_date=payload.invoice_date,
        customer_id=customer_id,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone,
        customer_address=payload.customer_address,
        subtotal=payload.subtotal,
        total_quantity=payload.total_quantity,
        tax_type=payload.tax_type,
        gst_rate=payload.gst_rate,
        cgst_amount=payload.cgst_amount,
        sgst_amount=payload.sgst_amount,
        igst_amount=payload.igst_amount,
        round_off_enabled=payload.round_off_enabled,
        round_off_amount=payload.round_off_amount,
        grand_total=payload.grand_total,
        amount_in_words=payload.amount_in_words,
        sync_status="synced",
    )
    for item in payload.items:
        invoice.items.append(
            InvoiceItem(
                product_id=item.product_id,
                sl_no=item.sl_no,
                product_name=item.product_name,
                unit=item.unit,
                quantity=item.quantity,
                rate=item.rate,
                amount=item.amount,
            )
        )

    db.add(invoice)
    db.add(
        SyncEvent(
            entity_type="invoice",
            entity_id=payload.client_invoice_id,
            status="synced",
        )
    )
    try:
        db.commit()
    except Exception as exc:
        db.rollback()
        db.add(
            SyncEvent(
                entity_type="invoice",
                entity_id=payload.client_invoice_id,
                status="failed",
                error_message=str(exc),
            )
        )
        db.commit()
        send_sync_failure_alert(db, payload.client_invoice_id, str(exc))
        raise

    db.refresh(invoice)
    invoice = db.query(Invoice).options(joinedload(Invoice.items)).filter(Invoice.id == invoice.id).first()
    send_invoice_notification(db, invoice)
    return invoice, "created"


@router.get("", response_model=list[InvoiceOut])
def list_invoices(
    search: str | None = Query(default=None),
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    customer_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Invoice).options(joinedload(Invoice.items))
    if search:
        term = f"%{search.strip()}%"
        query = query.filter((Invoice.invoice_number.ilike(term)) | (Invoice.customer_name.ilike(term)))
    if date_from:
        query = query.filter(Invoice.invoice_date >= date_from)
    if date_to:
        query = query.filter(Invoice.invoice_date <= date_to)
    if customer_id:
        query = query.filter(Invoice.customer_id == customer_id)
    return query.order_by(Invoice.invoice_date.desc(), Invoice.created_at.desc()).all()


@router.get("/{invoice_id}", response_model=InvoiceOut)
def get_invoice(invoice_id: str, db: Session = Depends(get_db)):
    invoice = db.query(Invoice).options(joinedload(Invoice.items)).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return invoice


@router.post("", response_model=InvoiceOut, status_code=status.HTTP_201_CREATED)
def create_invoice(payload: InvoiceCreate, db: Session = Depends(get_db)):
    invoice, _ = persist_invoice_idempotent(db, payload)
    return invoice


@router.get("/{invoice_id}/pdf")
def download_invoice_pdf(invoice_id: str, db: Session = Depends(get_db)):
    invoice = db.query(Invoice).options(joinedload(Invoice.items)).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    biz = db.query(BusinessSetting).filter(BusinessSetting.id == 1).first()
    if not biz:
        biz = BusinessSetting(id=1)
    pdf_bytes = generate_invoice_pdf(invoice, biz)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{invoice.invoice_number}.pdf"'},
    )
