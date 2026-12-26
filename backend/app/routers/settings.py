from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import BusinessSetting
from app.schemas import BusinessSettingOut, BusinessSettingUpdate

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("", response_model=BusinessSettingOut)
def get_business_settings(db: Session = Depends(get_db)):
    biz = db.query(BusinessSetting).filter(BusinessSetting.id == 1).first()
    if not biz:
        biz = BusinessSetting(id=1)
        db.add(biz)
        db.commit()
        db.refresh(biz)
    return biz


@router.put("", response_model=BusinessSettingOut)
def update_business_settings(payload: BusinessSettingUpdate, db: Session = Depends(get_db)):
    biz = db.query(BusinessSetting).filter(BusinessSetting.id == 1).first()
    if not biz:
        biz = BusinessSetting(id=1)
        db.add(biz)
        db.flush()
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(biz, key, value)
    db.commit()
    db.refresh(biz)
    return biz
