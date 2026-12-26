from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_admin
from app.database import get_db
from app.models import AdminUser, SyncEvent
from app.routers.invoices import persist_invoice_idempotent
from app.schemas import SyncEventOut, SyncInvoiceResult, SyncInvoicesRequest, SyncInvoicesResponse

router = APIRouter(prefix="/api/sync", tags=["sync"])


@router.post("/invoices", response_model=SyncInvoicesResponse)
def sync_invoices(payload: SyncInvoicesRequest, db: Session = Depends(get_db)):
    results: list[SyncInvoiceResult] = []
    for inv_payload in payload.invoices:
        try:
            invoice, sync_state = persist_invoice_idempotent(db, inv_payload)
            results.append(
                SyncInvoiceResult(
                    client_invoice_id=inv_payload.client_invoice_id,
                    invoice_id=invoice.id,
                    invoice_number=invoice.invoice_number,
                    status=sync_state,  # "created" | "already_synced"
                )
            )
        except Exception as exc:
            results.append(
                SyncInvoiceResult(
                    client_invoice_id=inv_payload.client_invoice_id,
                    invoice_number=inv_payload.invoice_number,
                    status="failed",
                    error=str(exc),
                )
            )
    return SyncInvoicesResponse(results=results)


@router.get("/events", response_model=list[SyncEventOut])
def list_sync_events(
    _: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return db.query(SyncEvent).order_by(SyncEvent.created_at.desc()).limit(200).all()
