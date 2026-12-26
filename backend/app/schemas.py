from datetime import datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    display_order: int


class ProductBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    category_id: int
    selling_price: Decimal | None = Field(default=None, ge=0)
    unit: str = Field(default="Pcs", min_length=1, max_length=30)
    image_url: str | None = None
    is_active: bool = True


class ProductCreate(ProductBase):
    id: str | None = None


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    category_id: int | None = None
    selling_price: Decimal | None = Field(default=None, ge=0)
    unit: str | None = Field(default=None, min_length=1, max_length=30)
    image_url: str | None = None
    is_active: bool | None = None


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    category_id: int
    category_name: str = ""
    selling_price: Decimal | None = None
    unit: str
    image_url: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class CustomerBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=180)
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = None


class CustomerCreate(CustomerBase):
    id: str | None = None


class CustomerUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=180)
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = None


class CustomerOut(CustomerBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: datetime
    updated_at: datetime


class CustomerSummaryOut(CustomerOut):
    invoice_count: int = 0
    total_purchases: Decimal = Decimal("0.00")


class InvoiceItemIn(BaseModel):
    product_id: str | None = None
    sl_no: int = Field(..., ge=1)
    product_name: str = Field(..., min_length=1, max_length=200)
    unit: str = Field(default="Pcs", max_length=30)
    quantity: int = Field(..., ge=1)
    rate: Decimal = Field(..., ge=0)
    amount: Decimal = Field(..., ge=0)


class InvoiceItemOut(InvoiceItemIn):
    model_config = ConfigDict(from_attributes=True)
    id: str
    invoice_id: str


class InvoiceCreate(BaseModel):
    client_invoice_id: str = Field(..., min_length=1, max_length=64)
    invoice_number: str = Field(..., min_length=1, max_length=40)
    invoice_date: datetime
    customer_id: str | None = None
    customer_name: str = Field(default="Walk-in Customer", min_length=1, max_length=180)
    customer_phone: str | None = None
    customer_address: str | None = None
    subtotal: Decimal = Field(..., ge=0)
    total_quantity: int = Field(..., ge=1)
    tax_type: Literal["CGST_SGST", "IGST"] = "CGST_SGST"
    gst_rate: Decimal = Field(..., ge=0, le=100)
    cgst_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    sgst_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    igst_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    round_off_enabled: bool = True
    round_off_amount: Decimal = Field(default=Decimal("0.00"))
    grand_total: Decimal = Field(..., ge=0)
    amount_in_words: str = Field(..., min_length=1)
    items: list[InvoiceItemIn] = Field(..., min_length=1)


class InvoiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    client_invoice_id: str
    invoice_number: str
    invoice_date: datetime
    customer_id: str | None = None
    customer_name: str
    customer_phone: str | None = None
    customer_address: str | None = None
    subtotal: Decimal
    total_quantity: int
    tax_type: str
    gst_rate: Decimal
    cgst_amount: Decimal
    sgst_amount: Decimal
    igst_amount: Decimal
    round_off_enabled: bool
    round_off_amount: Decimal
    grand_total: Decimal
    amount_in_words: str
    sync_status: str
    created_at: datetime
    items: list[InvoiceItemOut] = []


class SyncInvoicesRequest(BaseModel):
    invoices: list[InvoiceCreate]


class SyncInvoiceResult(BaseModel):
    client_invoice_id: str
    invoice_id: str | None = None
    invoice_number: str
    status: Literal["created", "already_synced", "failed"]
    error: str | None = None


class SyncInvoicesResponse(BaseModel):
    results: list[SyncInvoiceResult]


class SyncEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    entity_type: str
    entity_id: str
    status: str
    error_message: str | None = None
    created_at: datetime


class BusinessSettingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    business_name: str
    tagline: str
    address: str
    phone: str
    email: str | None = None
    gstin: str | None = None
    default_gst_rate: Decimal
    default_tax_type: str
    invoice_prefix: str
    next_invoice_seq: int


class BusinessSettingUpdate(BaseModel):
    business_name: str | None = None
    tagline: str | None = None
    address: str | None = None
    phone: str | None = None
    email: str | None = None
    gstin: str | None = None
    default_gst_rate: Decimal | None = Field(default=None, ge=0, le=100)
    default_tax_type: Literal["CGST_SGST", "IGST"] | None = None
    invoice_prefix: str | None = None


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str


class DashboardSummary(BaseModel):
    total_sales: Decimal
    today_sales: Decimal
    total_invoices: int
    total_customers: int
    total_products: int
    synced_invoices: int
    failed_sync_events: int
