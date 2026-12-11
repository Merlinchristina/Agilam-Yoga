# Agilam Yoga Centre — Production Infrastructure, Security, Performance & SEO Audit

This document summarizes the production hardening applied to the existing Agilam Yoga Centre stack (React + Vite separated Public & Admin frontends, Express + TypeScript API, SQLite database, and local/Supabase image storage) without introducing unnecessary enterprise infrastructure (no Kubernetes, Redis, or multi-node load balancers).

---

## 1. Feature Audit (Existing vs. Added)

| Area | Already Existed | Added / Hardened | Purpose & Cost |
| :--- | :--- | :--- | :--- |
| **Separate Public & Admin Apps** | Separate `vite.config.ts` (`dist/`) & `vite.admin.config.ts` (`dist-admin/`), `AdminApp.tsx` `/login` guard | Static security & cache headers in `vercel.json` and `vercel.admin.json` (`X-Robots-Tag: noindex, nofollow`, `X-Frame-Options: DENY`) | Isolates public traffic from admin interface; **$0/mo** on Vercel Hobby or Cloudflare Pages |
| **Domain, HTTPS & CDN** | Express `helmet`, `cors` origin allowlist | `app.set('trust proxy', 1)`, optional `FORCE_HTTPS=true` HTTP→HTTPS redirect (`server/index.ts`), `1y immutable` cache on `/assets/*`, `7d` cache on `/uploads/*` | Enforces TLS behind Cloudflare/proxy and speeds repeat visits; **$0/mo** on Cloudflare Free DNS + CDN |
| **Rate Limiting & Brute-Force Protection** | `express-rate-limit` dependency installed | Global `/api` limiter (`240 req/min`), strict `/api/auth/login` limiter (`10 attempts / 15 min`), public `/bookings` & `/enquiries` limiter (`15 / 15 min`), `LOGIN_FAILED` audit logs | Stops brute-force sign-ins and form spam; **$0/mo** (in-memory single-instance Express) |
| **RBAC, CSRF & Input Security** | `scrypt` + `timingSafeEqual`, HMAC-SHA256 `httpOnly` cookie, `requireAdmin` DB user check, `zod` validation, parameterized SQLite | `requireRole('super_admin', 'admin')` RBAC guard & `verifyAllowedOrigin` origin check (`server/middleware/auth.ts`), zero booking `DELETE` routes (preserves historical bookings) | Enforces server-side authorization & protects historical records; **$0/mo** |
| **Database Performance & Reliability** | SQLite WAL mode + `foreign_keys = ON` | `PRAGMA synchronous = NORMAL`, `busy_timeout = 5000`, 9 secondary indexes (`bookings`, `media_assets`, `programs`, `hero_slides`, `contact_enquiries`, `activity_logs`, `whatsapp_logs`), hot online backups (`VACUUM INTO` + `PRAGMA integrity_check` in `server/services/backup.ts`) | Fast filtered queries and verified automated daily backups (14 retained); **$0/mo** |
| **Pagination & Gallery Efficiency** | `loading="lazy"` on images | `paginateItems()` across `/api/public/gallery`, `/api/admin/bookings`, `/api/admin/enquiries`, `/api/admin/whatsapp-logs`; **Load More Photos** (`18`/page) + `decoding="async"` in `GalleryPage.tsx` | Keeps DOM light as photo gallery grows; **$0/mo** |
| **SEO & Local Search (Ariyalur)** | Static Open Graph meta in `index.html` | `public/robots.txt`, `public/sitemap.xml`, per-route `SeoHead.tsx` (`title`, `description`, `canonical`, Open Graph, Twitter, Ariyalur `SportsActivityLocation` JSON-LD without fake reviews) | Improves local Ariyalur search indexing & Google Search Console readiness; **$0/mo** |
| **Monitoring, Alerting & CI/CD** | `/api/health` basic ping | Live DB `SELECT 1` check in `/api/health` (`503` on failure), `server/services/logger.ts` (secret/PII redaction, rolling avg/p95 latency, slow-request logs, `ALERT_WEBHOOK_URL`), Admin System Health & Backup panel (`AdminDashboardPage.tsx`), `.github/workflows/ci-cd.yml` | Early detection of downtime, latency spikes, or backup failures; **$0/mo** (GitHub Actions public/free minutes + UptimeRobot Free 5-min checks) |

> **Note on Connection Pooling:** SQLite runs embedded in-process (`node:sqlite`) and does not use TCP connection pools. If you migrate to PostgreSQL/Supabase Postgres in the future, enable Supabase Transaction Pooler (`pgbouncer` port `6543`) via your connection string.

---

## 2. Database Backup & Restoration Procedure

1. **Automated Backups (`server/services/backup.ts`):**
   - Runs automatically on startup (if older than `BACKUP_INTERVAL_HOURS`, default `24`) and periodically every `24` hours into `server/data/backups/agilam-YYYYMMDD-HHMMSS.db`.
   - Each backup uses SQLite `VACUUM INTO` and immediately verifies integrity with `PRAGMA integrity_check;`.
   - Administrators can also trigger a verified backup anytime from **Admin Portal → Overview → Create Backup Now**.
2. **Restoring a Backup:**
   1. Stop the backend server (`Ctrl+C` or hosting service stop).
   2. Verify the chosen backup file:
      ```powershell
      node -e "const {DatabaseSync}=require('node:sqlite'); const db=new DatabaseSync('server/data/backups/<BACKUP_FILE>.db',{readOnly:true}); console.log(db.prepare('PRAGMA integrity_check;').get());"
      ```
   3. Copy `server/data/agilam.db` to a safety copy (`agilam.db.before-restore`), then replace `server/data/agilam.db` (removing stale `-wal` / `-shm` files if present) with the verified backup file.
   4. Start the backend server (`npm run start`) and confirm `GET /api/health` returns `{"ok":true,"db":"connected"}`.

---

## 3. Manual Configuration Checklist (Before Go-Live)

1. **Domain, Cloudflare DNS & HTTPS:**
   - Add `www.agilamyogacentre.in` (Public Website) and `admin.agilamyogacentre.in` (Admin Portal) CNAME/A records in Cloudflare DNS (Proxied / Orange Cloud) and `api.agilamyogacentre.in` pointing to your Node backend host.
   - Set Cloudflare SSL/TLS mode to **Full (strict)** and enable **Always Use HTTPS**.
   - In backend `.env`, set `NODE_ENV=production`, `FORCE_HTTPS=true`, `JWT_SECRET` (strong 64+ char random secret), `PUBLIC_SITE_ORIGIN=https://www.agilamyogacentre.in`, `ADMIN_SITE_ORIGIN=https://admin.agilamyogacentre.in`, `COOKIE_DOMAIN=.agilamyogacentre.in`, and `COOKIE_SAME_SITE=lax`.
   - In frontend build env vars, set `VITE_API_BASE_URL=https://api.agilamyogacentre.in` and (for Admin Portal) `VITE_PUBLIC_SITE_URL=https://www.agilamyogacentre.in`.
2. **External Uptime & Alerts ($0/mo):**
   - Point **UptimeRobot** or **Better Stack** (free tier) at `https://api.agilamyogacentre.in/api/health` (checks every 5 minutes, alerts on non-200).
   - Optionally set `ALERT_WEBHOOK_URL` in backend `.env` to a Discord/Slack/ntfy webhook for critical 500/backup alerts.
3. **Google Search Console:**
   - Verify `https://www.agilamyogacentre.in` in Google Search Console via DNS TXT record in Cloudflare.
   - Submit `https://www.agilamyogacentre.in/sitemap.xml`.
4. **GitHub CI/CD Secrets & Rollback:**
   - Add `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID_PUBLIC`, `VERCEL_PROJECT_ID_ADMIN` in GitHub Repository Secrets if using automated Vercel deployment in `.github/workflows/ci-cd.yml`.
   - **Rollback:** In Vercel, promote the previous working deployment in **Deployments → Instant Rollback**; on backend hosts (Render/Railway/VPS), redeploy the previous git tag/commit and restore the latest `server/data/backups/agilam-*.db` if schema/data rollback is needed.
