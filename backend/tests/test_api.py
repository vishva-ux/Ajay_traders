from datetime import datetime, timezone
from decimal import Decimal
import os
from fastapi.testclient import TestClient

os.environ["DATABASE_URL"] = "sqlite:///./test_ajay_traders.db"
os.environ["DISCORD_WEBHOOK_URL"] = ""

from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


def test_full_backend_flow():
    Base.metadata.drop_all(bind=engine)
    with TestClient(app) as client:
        # 1. Health
        assert client.get("/health").status_code == 200

        # 2. Preloaded categories (7) and products (50) with empty prices
        cats = client.get("/api/categories").json()
        assert len(cats) == 7

        products = client.get("/api/products").json()
        assert len(products) == 50
        assert all(p["selling_price"] is None for p in products)

        # 3. Edit product price and name
        p0 = products[0]
        upd = client.put(
            f"/api/products/{p0['id']}",
            json={"name": "160G Detergent Soap Updated", "selling_price": "125.50"},
        )
        assert upd.status_code == 200
        assert upd.json()["name"] == "160G Detergent Soap Updated"
        assert Decimal(upd.json()["selling_price"]) == Decimal("125.50")

        # 4. Sync invoice idempotently
        invoice_payload = {
            "client_invoice_id": "cli-inv-001",
            "invoice_number": "AT-000001",
            "invoice_date": datetime.now(timezone.utc).isoformat(),
            "customer_name": "Sri Murugan Stores",
            "customer_phone": "9876543210",
            "subtotal": "10000.00",
            "total_quantity": 10,
            "tax_type": "CGST_SGST",
            "gst_rate": "18.00",
            "cgst_amount": "900.00",
            "sgst_amount": "900.00",
            "igst_amount": "0.00",
            "round_off_enabled": True,
            "round_off_amount": "0.00",
            "grand_total": "11800.00",
            "amount_in_words": "INR Eleven Thousand Eight Hundred Only",
            "items": [
                {
                    "product_id": p0["id"],
                    "sl_no": 1,
                    "product_name": "160G Detergent Soap Updated",
                    "unit": "Pcs",
                    "quantity": 10,
                    "rate": "1000.00",
                    "amount": "10000.00",
                }
            ],
        }
        sync_res1 = client.post("/api/sync/invoices", json={"invoices": [invoice_payload]})
        assert sync_res1.status_code == 200
        assert sync_res1.json()["results"][0]["status"] == "created"
        inv_id = sync_res1.json()["results"][0]["invoice_id"]

        # Retry same invoice -> already_synced (no duplicate)
        sync_res2 = client.post("/api/sync/invoices", json={"invoices": [invoice_payload]})
        assert sync_res2.status_code == 200
        assert sync_res2.json()["results"][0]["status"] == "already_synced"

        # 5. PDF export
        pdf_res = client.get(f"/api/invoices/{inv_id}/pdf")
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"
        assert pdf_res.content[:4] == b"%PDF"

        # 6. Admin auth & summary
        login_res = client.post("/api/auth/login", json={"username": "admin", "password": "AjayTraders@2026"})
        assert login_res.status_code == 200
        token = login_res.json()["access_token"]
        summary_res = client.get("/api/reports/summary", headers={"Authorization": f"Bearer {token}"})
        assert summary_res.status_code == 200
        assert summary_res.json()["total_invoices"] == 1
        assert Decimal(summary_res.json()["total_sales"]) == Decimal("11800.00")
