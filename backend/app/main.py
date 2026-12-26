from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import auth, customers, invoices, products, reports, settings as settings_router, sync
from app.seed import seed_initial_data

app_settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    upload_path = Path(app_settings.UPLOAD_DIR) / "products"
    upload_path.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


app = FastAPI(title=app_settings.APP_NAME, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=app_settings.cors_origin_list,
    allow_origin_regex=r"^https://.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

uploads_root = Path(app_settings.UPLOAD_DIR)
uploads_root.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_root)), name="uploads")

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(customers.router)
app.include_router(invoices.router)
app.include_router(sync.router)
app.include_router(reports.router)
app.include_router(settings_router.router)


@app.get("/health")
def health():
    return {"status": "ok", "service": app_settings.APP_NAME}
