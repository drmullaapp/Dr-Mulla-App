# Developer Handover Guide

This document is for a new developer taking over this project.

---

## What This App Does

A healthcare communication platform with:
- **AI chat assistant** on the web (Groq Llama 70B, provider-swappable)
- **WhatsApp AI bot** with per-patient conversation memory
- **Admin dashboard** for staff to view threads and chat history
- **Role-based access** (admin, doctor, staff, patient)

---

## First-Time Setup (New Developer)

### 1. Clone and install
```bash
git clone <repo-url>
pnpm install
```

### 2. Set environment variables
Copy these to Replit Secrets (or `.env` locally):
```
SESSION_SECRET=<generate a random 64-char string>
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_ANON_KEY=<from Supabase dashboard>
SUPABASE_SERVICE_ROLE_KEY=<from Supabase dashboard — keep this secret>
GROQ_API_KEY=<from console.groq.com>
TWILIO_ACCOUNT_SID=<from Twilio console>
TWILIO_AUTH_TOKEN=<from Twilio console>
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
```

### 3. Run database migrations
In Supabase Dashboard → SQL Editor, run in order:
1. `lib/db/migrations/0001_initial_schema.sql`
2. `lib/db/migrations/0002_rls_policies.sql`

### 4. Start development
Workflows start automatically in Replit. Or locally:
```bash
pnpm --filter @workspace/api-server run dev   # API on port 5000
pnpm --filter @workspace/web run dev          # Frontend on port 3000
```

---

## Making Changes

### Adding a new API endpoint
1. Add the endpoint to `lib/api-spec/openapi.yaml`
2. Run codegen: `pnpm --filter @workspace/api-spec run codegen`
3. Add the route in `artifacts/api-server/src/routes/`
4. Use the generated Zod schema to validate inputs
5. Add middleware: `requireAuth`, `requireRole(...)`, `audit(...)` as needed

### Adding a new database table
1. Create `lib/db/src/schema/<table>.ts` using Drizzle
2. Export it from `lib/db/src/schema/index.ts`
3. Write a new migration SQL file in `lib/db/migrations/`
4. Add RLS policies in the same or a new migration file
5. Run: `pnpm --filter @workspace/db run push` (dev) or apply SQL in Supabase (prod)

### Switching AI providers
Change two env vars — no code changes:
```
AI_PROVIDER=openai
AI_MODEL=gpt-4o
```
Then install the SDK if needed:
```bash
pnpm --filter @workspace/api-server add openai
```

---

## Key Files

| File | Purpose |
|---|---|
| `lib/api-spec/openapi.yaml` | API source of truth — change this first |
| `artifacts/api-server/src/config/index.ts` | All env var access |
| `artifacts/api-server/src/services/ai.ts` | AI provider adapter |
| `artifacts/api-server/src/middleware/rbac.ts` | Role guard |
| `artifacts/api-server/src/middleware/auth.ts` | JWT auth |
| `artifacts/api-server/src/services/audit.ts` | Audit logging |
| `lib/db/src/schema/` | Database tables (Drizzle) |
| `lib/db/migrations/` | SQL migration files |

---

## Coding Conventions

- **No `process.env` in routes/services** — use `config` from `src/config/index.ts`
- **No `console.log`** — use `req.log` in routes, `logger` elsewhere
- **No direct Supabase/Groq/Twilio calls in routes** — go through `services/`
- **Protect routes** — always add `requireAuth` + `requireRole()` to sensitive endpoints
- **Audit important actions** — add `audit("resource.action")` middleware to writes
- **API contract first** — update `openapi.yaml` before writing route code

---

## Architecture Decisions

1. **Contract-first API** (OpenAPI → codegen) — frontend and backend stay in sync automatically
2. **Service layer** — routes are thin HTTP handlers; all logic lives in services
3. **Provider abstraction** — AI, WhatsApp, and DB are swappable via env vars
4. **RLS at the database layer** — security enforced even if middleware has a bug
5. **Audit trail** — `audit_logs` is append-only; no row is ever updated or deleted
6. **No vendor lock-in** — AI, SMS, and DB providers can all be replaced independently

---

## Running in Production

This app deploys to Replit. In production:
- `NODE_ENV=production` is set automatically
- All secrets must be in Replit Secrets (never in code)
- `SUPABASE_SERVICE_ROLE_KEY` is only used server-side — never expose to the browser
- RLS policies enforce access control even without middleware (defense in depth)
