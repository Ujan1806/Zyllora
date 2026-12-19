# Zyllora — Production Deployment Guide (Limited Public Beta)

> **Important:** No paid service is enabled automatically. Review every commercial-use restriction below and approve any paid upgrade before switching from beta to commercial launch.

---

## 1. Hosting Comparison & Free-Tier Limits (Verified)

| Layer | Option | Free-Tier Limits | Sleep / Idle Behaviour | Commercial Use on Free Tier? | Low-Cost Upgrade Path |
|---|---|---|---|---|---|
| **Frontend (React + Vite)** | **Cloudflare Pages** *(Recommended)* | Unlimited static bandwidth & requests, 500 builds/mo, 25 MiB max file size | Always-on global edge CDN (no sleep) | **Yes** (static web app; not a file/video CDN) | Paid plan optional if heavy Workers/Functions traffic exceeds 100k req/day |
| **Frontend (Alternative)** | Vercel Hobby | 100 GB transfer/mo, 1M function invocations | Always-on CDN | **No** (ToS Section 4 restricts Hobby to personal/non-commercial use) | Vercel Pro (~$20/mo) required for commercial use |
| **Backend (FastAPI)** | Render Free Web Service | 750 free instance hrs/mo | **Sleeps after 15 min idle** (30–60s cold start) | Allowed for prototypes/beta, **not intended for production** | Render Starter (~$7/mo) eliminates idle sleep |
| **Database & Storage** | Supabase Free | 500 MB Postgres DB, 1 GB Storage bucket | **Pauses after 7 days inactivity** | **Yes** (no SLA or auto daily backups) | Supabase Pro (~$25/mo) adds daily backups & removes inactivity pause |

### Recommended Low-Cost Beta Architecture
- **Frontend:** **Cloudflare Pages** (Free, commercial-use friendly, unlimited bandwidth, automatic HTTPS) using `frontend/public/_redirects` for React Router SPA fallback.
- **Backend:** **Render Free** strictly for early invite-only testing, upgrading to **Render Starter ($7/mo)** before real student traffic so API calls never cold-start after 15 minutes. Uses `backend/Dockerfile`.
- **Database, Auth & Storage:** **Supabase Free** for early beta, upgrading to **Supabase Pro ($25/mo)** once storing critical user data or surpassing 500 MB DB / 1 GB PDF storage so daily automated backups are active.

---

## 2. Database Migrations (Supabase SQL Editor)

Execute migrations **in exact numerical order** on your production Supabase project:

1. `database/migrations/001_initial_schema.sql`
2. `database/migrations/002_storage_and_documents.sql`
3. `database/migrations/003_pgvector_and_embeddings.sql`
4. `database/migrations/004_tutor_modes_and_preferences.sql`
5. `database/migrations/005_quizzes_and_assessments.sql`
6. `database/migrations/006_beta_usage_and_feedback.sql`

Confirm in **Supabase Dashboard > Storage** that the `documents` bucket has **Public = OFF**.

---

## 3. Backend Deployment (FastAPI Docker Container)

1. Point your hosting provider (e.g., Render Web Service) to the `backend/` root directory using `backend/Dockerfile`.
2. Configure **Production Environment Variables** (never commit these to Git):
   ```env
   ENVIRONMENT=production
   DEBUG=false
   ENABLE_DEMO_PREVIEW_AUTH=false
   LOG_LEVEL=INFO
   BACKEND_CORS_ORIGINS=https://your-zyllora-domain.pages.dev

   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_ANON_KEY=<anon-key>
   SUPABASE_JWT_SECRET=<jwt-secret>
   SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
   STORAGE_BUCKET=documents

   AI_PROVIDER=gemini
   GEMINI_API_KEY=<production-gemini-key>
   GEMINI_MODEL=gemini-1.5-flash
   EMBEDDING_PROVIDER=gemini
   EMBEDDING_MODEL=text-embedding-004
   EMBEDDING_DIMENSIONS=768

   MAX_FILE_SIZE_MB=50
   MAX_PAGE_COUNT=200
   FREE_MAX_DOCUMENTS=5
   FREE_MAX_MONTHLY_MESSAGES=50
   FREE_MAX_MONTHLY_QUIZZES=10
   RATE_LIMIT_REQUESTS_PER_MINUTE=60
   ```
3. Configure Health Check path: `/api/v1/health` (HTTPS enforced automatically by host).

---

## 4. Frontend Deployment (Cloudflare Pages)

1. Connect your repository in Cloudflare Pages:
   - **Root directory:** `frontend`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
2. Set environment variables:
   ```env
   VITE_API_BASE_URL=https://api.your-zyllora-domain.com/api/v1
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-public-key>
   VITE_GOOGLE_AUTH_ENABLED=false
   ```
   > **Security Rule:** NEVER add `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` to frontend variables.

---

## 5. Logging, Monitoring, Backup & Recovery

- **Logging:** `SecretRedactingFilter` in `backend/app/utils/logger.py` masks `?key=...`, `Bearer ...`, `AIza...`, and `sk-...` tokens before stdout emission.
- **Error Monitoring:** Connect Render/Railway log drains or optional Sentry SDK (free developer tier) prior to scaling. Monitor HTTP `429` (quota/rate limit) and `502` (AI provider errors) spikes.
- **Health Monitoring:** Point an uptime checker (e.g., UptimeRobot free tier) at `GET /api/v1/health`.
- **Backups & Recovery:**
  - Free tier: Export periodic PostgreSQL schema/data snapshots via `pg_dump` or Supabase CLI.
  - Production paid tier: Enable Supabase Pro daily automated backups and Point-in-Time Recovery (PITR).
  - Verify storage-to-database consistency periodically so deleted documents have no orphaned bucket files.
