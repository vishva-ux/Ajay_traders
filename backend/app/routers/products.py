from pathlib import Path
import uuid
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.database import get_db
from app.models import Category, Product
from app.schemas import CategoryOut, ProductCreate, ProductOut, ProductUpdate

router = APIRouter(prefix="/api", tags=["products"])


def _to_product_out(product: Product) -> ProductOut:
    return ProductOut(
        id=product.id,
        name=product.name,
        category_id=product.category_id,
        category_name=product.category_rel.name if product.category_rel else "",
        selling_price=product.selling_price,
        unit=product.unit,
        image_url=product.image_url,
        is_active=product.is_active,
        created_at=product.created_at,
        updated_at=product.updated_at,
    )


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return db.query(Category).order_by(Category.display_order.asc(), Category.id.asc()).all()


@router.get("/products", response_model=list[ProductOut])
def list_products(
    search: str | None = Query(default=None),
    category_id: int | None = Query(default=None),
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    query = db.query(Product).options(joinedload(Product.category_rel))
    if not include_inactive:
        query = query.filter(Product.is_active.is_(True))
    if category_id is not None:
        query = query.filter(Product.category_id == category_id)
    if search:
        query = query.filter(Product.name.ilike(f"%{search.strip()}%"))
    products = query.order_by(Product.category_id.asc(), Product.name.asc()).all()
    return [_to_product_out(p) for p in products]


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreate, db: Session = Depends(get_db)):
    cat = db.query(Category).filter(Category.id == payload.category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    if payload.id:
        existing = db.query(Product).options(joinedload(Product.category_rel)).filter(Product.id == payload.id).first()
        if existing:
            existing.name = payload.name
            existing.category_id = payload.category_id
            existing.selling_price = payload.selling_price
            existing.unit = payload.unit
            if payload.image_url is not None:
                existing.image_url = payload.image_url
            existing.is_active = payload.is_active
            db.commit()
            db.refresh(existing)
            return _to_product_out(existing)

    product = Product(
        id=payload.id or str(uuid.uuid4()),
        name=payload.name.strip(),
        category_id=payload.category_id,
        selling_price=payload.selling_price,
        unit=payload.unit.strip(),
        image_url=payload.image_url,
        is_active=payload.is_active,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    product = db.query(Product).options(joinedload(Product.category_rel)).filter(Product.id == product.id).first()
    return _to_product_out(product)


@router.put("/products/{product_id}", response_model=ProductOut)
def update_product(product_id: str, payload: ProductUpdate, db: Session = Depends(get_db)):
    product = db.query(Product).options(joinedload(Product.category_rel)).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    data = payload.model_dump(exclude_unset=True)
    if "category_id" in data:
        cat = db.query(Category).filter(Category.id == data["category_id"]).first()
        if not cat:
            raise HTTPException(status_code=404, detail="Category not found")
    for key, value in data.items():
        setattr(product, key, value.strip() if isinstance(value, str) else value)

    db.commit()
    db.refresh(product)
    product = db.query(Product).options(joinedload(Product.category_rel)).filter(Product.id == product.id).first()
    return _to_product_out(product)


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: str, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.is_active = False
    db.commit()
    return None


@router.post("/products/{product_id}/image", response_model=ProductOut)
async def upload_product_image(
    product_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    product = db.query(Product).options(joinedload(Product.category_rel)).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    settings = get_settings()
    upload_dir = Path(settings.UPLOAD_DIR) / "products"
    upload_dir.mkdir(parents=True, exist_ok=True)

    ext = Path(file.filename or "photo.jpg").suffix.lower() or ".jpg"
    if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
        ext = ".jpg"
    filename = f"{product_id}_{uuid.uuid4().hex[:8]}{ext}"
    dest = upload_dir / filename
    content = await file.read()
    dest.write_bytes(content)

    product.image_url = f"/uploads/products/{filename}"
    db.commit()
    db.refresh(product)
    return _to_product_out(product)
