# Ajay Traders – Professional Android Billing System

Complete wholesale billing, offline-first SQLite + PostgreSQL synchronization, A4 PDF invoice printing, Creator Admin Dashboard, and secure Discord webhook notifications for **Ajay Traders**.

## Monorepo Structure

```text
Ajay_Traders/
  mobile-app/       # React Native + Expo + TypeScript + NativeWind + expo-sqlite
  backend/          # Python FastAPI + SQLAlchemy + Alembic + PostgreSQL + ReportLab + HTTPX
  admin-dashboard/  # React + TypeScript + Vite + Tailwind CSS + Recharts
  docker-compose.yml
  .env.example
  README.md
```

## 1. Environment Setup

Copy `.env.example` to `.env` and fill in your secrets (especially your regenerated `DISCORD_WEBHOOK_URL`):

```bash
cp .env.example .env
```

> **Security:** Never commit `.env` or expose `DISCORD_WEBHOOK_URL` in `mobile-app/` or `admin-dashboard/`. It is read exclusively by the Python backend.

## 2. Run Backend & Admin Dashboard (Docker)

```bash
docker compose up --build -d
```

- FastAPI Backend: `http://localhost:8000` (Swagger docs at `http://localhost:8000/docs`)
- Creator Admin Dashboard: `http://localhost:5173` (Default login from `.env`: `admin` / `AjayTraders@2026`)
- PostgreSQL: `localhost:5432`

### Local Development (Without Docker)

**Backend:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Admin Dashboard:**
```bash
cd admin-dashboard
npm install
npm run dev
```

## 3. Android App & APK Build

**Package:** `com.ajaytraders.billing`

```bash
cd mobile-app
npm install
npx expo start
```

### Generate Installable Android APK

**Option A: EAS Cloud Build (Recommended — no local Android SDK required):**
```bash
npm install -g eas-cli
eas login
cd mobile-app
eas build -p android --profile preview
```

**Option B: Local Gradle Release APK (requires Android Studio / Android SDK):**
```bash
cd mobile-app
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```

In the Android app's **Settings** screen, set **Backend API Base URL** to your deployed FastAPI server URL (for Android Emulator testing against local machine, use `http://10.0.2.2:8000`).
