import uuid
from sqlalchemy.orm import Session

from app.auth import hash_password, verify_password
from app.config import get_settings
from app.models import AdminUser, BusinessSetting, Category, Product

INITIAL_CATEGORIES: list[tuple[int, str]] = [
    (1, "Detergent Cake"),
    (2, "Detergent Powder"),
    (3, "Cleaning Powder"),
    (4, "Detergent Liquid"),
    (5, "Fabric Conditioner"),
    (6, "Dishwash Bar"),
    (7, "Scrubber"),
]

# Exact preloaded product names from Ajay Traders catalogue (prices intentionally None/unset)
INITIAL_PRODUCTS: list[tuple[str, str, str]] = [
    # DETERGENT CAKE
    ("Detergent Cake", "160G Detergent Soap", "Pcs"),
    ("Detergent Cake", "160G Detergent White Soap", "Pcs"),
    ("Detergent Cake", "160G Rose Detergent Soap", "Pcs"),
    ("Detergent Cake", "160G Orange Detergent Soap", "Pcs"),
    ("Detergent Cake", "160G 0001 Detergent Soap", "Pcs"),
    ("Detergent Cake", "300G Collor Shine White", "Pcs"),
    ("Detergent Cake", "240G Collor Shine Blue", "Pcs"),
    ("Detergent Cake", "250G Max Power Detergent Soap", "Pcs"),
    ("Detergent Cake", "225G Jumbo Detergent Soap", "Pcs"),
    # DETERGENT POWDER
    ("Detergent Powder", "40G EC Washing Powder", "Pcs"),
    ("Detergent Powder", "80G EC Washing Powder", "Pcs"),
    ("Detergent Powder", "500G EC Washing Powder", "Pcs"),
    ("Detergent Powder", "1KG EC Washing Powder", "Pcs"),
    ("Detergent Powder", "1.5KG EC Washing Powder", "Pcs"),
    ("Detergent Powder", "4KG EC Washing Powder", "Pcs"),
    ("Detergent Powder", "5KG EC Washing Powder Rose", "Pcs"),
    # CLEANING POWDER
    ("Cleaning Powder", "300G Cleaning Powder", "Pcs"),
    ("Cleaning Powder", "400G Cleaning Powder", "Pcs"),
    ("Cleaning Powder", "1KG Cleaning Powder", "Pcs"),
    # DETERGENT LIQUID
    ("Detergent Liquid", "800ML EC Detergent Liquid", "Pcs"),
    ("Detergent Liquid", "1.75Ltr EC Detergent Liquid", "Pcs"),
    ("Detergent Liquid", "5Ltr EC Detergent Liquid (Pouch)", "Pcs"),
    ("Detergent Liquid", "4Ltr EC Rose Detergent Liquid", "Pcs"),
    ("Detergent Liquid", "5Ltr EC Detergent Liquid Blue (Bottle)", "Pcs"),
    ("Detergent Liquid", "5Ltr EC Lavender Detergent Liquid (Bottle)", "Pcs"),
    ("Detergent Liquid", "5Ltr EC Madura Malli Detergent Liquid (Bottle)", "Pcs"),
    ("Detergent Liquid", "6Ltr EC 0001 Detergent Liquid", "Pcs"),
    # FABRIC CONDITIONER
    ("Fabric Conditioner", "18ML Fabcon", "Pcs"),
    ("Fabric Conditioner", "800ML Fabcon", "Pcs"),
    ("Fabric Conditioner", "19ML Fabcon", "Pcs"),
    ("Fabric Conditioner", "35ML EC Detergent Liquid", "Pcs"),
    ("Fabric Conditioner", "35ML EC Detergent Liquid", "Pcs"),
    ("Fabric Conditioner", "40ML Fabcon", "Pcs"),
    ("Fabric Conditioner", "40ML Fabcon", "Pcs"),
    ("Fabric Conditioner", "35ML EC Detergent Liquid Lavender", "Pcs"),
    ("Fabric Conditioner", "35ML EC Detergent Liquid Lavender", "Pcs"),
    ("Fabric Conditioner", "80ML EC Detergent Liquid", "Pcs"),
    ("Fabric Conditioner", "750ML Freshloo Toiler Clear (1+1)", "Set"),
    ("Fabric Conditioner", "450ML Fexa Dishwash Liquid (1+1)", "Set"),
    ("Fabric Conditioner", "1Ltr Bathroom & Floor Cleaner", "Pcs"),
    # DISHWASH BAR
    ("Dishwash Bar", "75G Dish Wash Soap", "Pcs"),
    ("Dishwash Bar", "160G Dish Wash Soap", "Pcs"),
    ("Dishwash Bar", "90G Dish Wash Bundle Pack (Set)", "Set"),
    ("Dishwash Bar", "160G 0001 Dish Wash Soap", "Pcs"),
    ("Dishwash Bar", "250G Dish Wash Round Soap", "Pcs"),
    ("Dishwash Bar", "500G Dish Wash Round Soap", "Pcs"),
    # SCRUBBER
    ("Scrubber", "Dishwash Green Scrubber", "Pcs"),
    ("Scrubber", "Steel Scrubber", "Pcs"),
    ("Scrubber", "Steel Scrubber", "Pcs"),
    ("Scrubber", "Scrubber 2 in 1 Green", "Pcs"),
]


def _deterministic_product_id(index: int, name: str) -> str:
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, f"ajaytraders.product.{index}.{name}"))


def seed_initial_data(db: Session) -> None:
    settings = get_settings()

    # 1. Business settings
    if not db.query(BusinessSetting).filter(BusinessSetting.id == 1).first():
        db.add(BusinessSetting(id=1))

    # 2. Admin user (keep password synced with ADMIN_PASSWORD env var on startup)
    admin_user = db.query(AdminUser).filter(AdminUser.username == settings.ADMIN_USERNAME).first()
    if not admin_user:
        db.add(
            AdminUser(
                username=settings.ADMIN_USERNAME,
                password_hash=hash_password(settings.ADMIN_PASSWORD),
                is_active=True,
            )
        )
    elif not verify_password(settings.ADMIN_PASSWORD, admin_user.password_hash):
        admin_user.password_hash = hash_password(settings.ADMIN_PASSWORD)
        admin_user.is_active = True

    # 3. Categories
    cat_map: dict[str, Category] = {}
    for order, cat_name in INITIAL_CATEGORIES:
        cat = db.query(Category).filter(Category.name == cat_name).first()
        if not cat:
            cat = Category(name=cat_name, display_order=order)
            db.add(cat)
            db.flush()
        cat_map[cat_name] = cat

    # 4. Preload products ONLY if products table is completely empty (never overwrite user edits/deletions)
    if db.query(Product).count() == 0:
        for idx, (cat_name, prod_name, unit) in enumerate(INITIAL_PRODUCTS, start=1):
            db.add(
                Product(
                    id=_deterministic_product_id(idx, prod_name),
                    name=prod_name,
                    category_id=cat_map[cat_name].id,
                    selling_price=None,
                    unit=unit,
                    image_url=None,
                    is_active=True,
                )
            )

    db.commit()
