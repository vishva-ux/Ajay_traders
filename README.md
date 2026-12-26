# Ajay Traders – Web Billing System

Wholesale billing, invoice management, A4 PDF printing, Creator Admin Dashboard, and secure Discord webhook notifications for **Ajay Traders**.

## Monorepo Structure

```text
Ajay_Traders/
  mobile-app/       # Billing Web App (Expo Web + React + TypeScript + NativeWind)
  backend/          # Python FastAPI + SQLAlchemy + Alembic + PostgreSQL + ReportLab + HTTPX
  admin-dashboard/  # Creator Admin Dashboard (React + TypeScript + Vite + Tailwind CSS + Recharts)
  docker-compose.yml
  .env.example
  README.md
```

## 1. Environment Setup

Copy `.env.example` to `.env` and fill in your secrets (especially your `DISCORD_WEBHOOK_URL`):

```bash
cp .env.example .env
```

> **Security:** Never commit `.env` or expose `DISCORD_WEBHOOK_URL` in `mobile-app/` or `admin-dashboard/`. It is read exclusively by the Python backend.

## 2. Local Development

**Backend:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Admin Dashboard (`http://localhost:5173`):**
```bash
cd admin-dashboard
npm install
npm run dev
```

**Billing Web App (`http://localhost:8081`):**
```bash
cd mobile-app
npm install
npm run web
```

### Or Run Backend & Admin Dashboard with Docker

```bash
docker compose up --build -d
```

- FastAPI Backend: `http://localhost:8000` (Swagger docs at `http://localhost:8000/docs`)
- Creator Admin Dashboard: `http://localhost:5173` (Default login from `.env`: `admin` / `AjayTraders@2026`)
- PostgreSQL: `localhost:5432`

## 3. Host Online (Render + Vercel)

### A. PostgreSQL & FastAPI Backend (Render)
1. Create a free **PostgreSQL** database on [Render](https://render.com) and copy its database URL.
2. Create a **Web Service** connected to this repository:
   - **Root Directory:** `backend`
   - **Runtime:** `Docker`
3. Set environment variables:
   - `DATABASE_URL` (your Render PostgreSQL URL)
   - `SECRET_KEY` (long random string)
   - `ADMIN_USERNAME=admin`
   - `ADMIN_PASSWORD` (strong password)
   - `DISCORD_WEBHOOK_URL` (your Discord webhook URL)
   - `CORS_ORIGINS` (comma-separated URLs of both deployed Vercel apps)
4. Copy your deployed backend URL (e.g. `https://ajay-traders-api.onrender.com`).

### B. Creator Admin Dashboard (Vercel)
1. Import this repository on [Vercel](https://vercel.com):
   - **Root Directory:** `admin-dashboard`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
2. Add Environment Variable:
   - `VITE_API_BASE_URL=https://ajay-traders-api.onrender.com`

### C. Billing Web App (Vercel)
1. Import this repository again as a second project on [Vercel](https://vercel.com):
   - **Root Directory:** `mobile-app`
   - **Build Command:** `npm run build:web`
   - **Output Directory:** `dist`
2. Add Environment Variable:
   - `EXPO_PUBLIC_API_BASE_URL=https://ajay-traders-api.onrender.com`
3. After both Vercel apps deploy, add both Vercel URLs to `CORS_ORIGINS` on Render.
