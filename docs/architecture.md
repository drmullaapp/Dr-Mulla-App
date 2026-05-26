# Architecture Overview

## Stack

| Layer | Technology | Notes |
|---|---|---|
| Frontend | React 18 + Vite | Dark-mode UI, React Query for data fetching |
| Backend | Express 5 + Node 24 | TypeScript, Pino logging, Zod validation |
| Database | Supabase (PostgreSQL) | Drizzle ORM for schema, RLS for access control |
| Auth | Supabase Auth | JWT, auto-creates user_profile on signup |
| AI | Groq (Llama 70B) | Provider-agnostic adapter, swap via env vars |
| Messaging | Twilio WhatsApp | Incoming webhook + outbound send |
| Validation | Zod v4 + OpenAPI | Contract-first: spec → codegen → types |

---

## Folder Structure

```
artifacts/
  api-server/          Express backend
    src/
      config/          ← All env vars go through here
      middleware/      ← auth.ts, rbac.ts, audit.ts
      routes/          ← Thin HTTP handlers only
      services/        ← Business logic (ai, supabase, twilio, audit)
      types/           ← express.d.ts (extends Request with user/roles)
      lib/             ← logger
  web/                 React frontend

lib/
  db/                  Drizzle schema + migrations SQL
    src/schema/        ← One file per table
    migrations/        ← SQL files, run in Supabase SQL editor
  api-spec/            OpenAPI YAML — source of truth for the API
  api-zod/             Generated Zod schemas (from codegen)
  api-client-react/    Generated React Query hooks (from codegen)

docs/                  This file + handover.md
```

---

## API Contract Flow

```
lib/api-spec/openapi.yaml
       ↓  pnpm --filter @workspace/api-spec run codegen
lib/api-zod/src/generated/       ← Zod schemas
lib/api-client-react/src/        ← React Query hooks
```

**Rule:** Never write API types by hand. Change the OpenAPI spec, run codegen, done.

---

## Authentication & Authorization

```
Request
  → requireAuth          Verifies Supabase JWT → sets req.user
  → requireRole("admin") Looks up user_roles table → sets req.roles
  → audit("action")      Logs to audit_logs on 2xx
  → route handler
```

### Roles

| Role | Access |
|---|---|
| `admin` | Full access to everything |
| `doctor` | Read WhatsApp threads, chat history, own profile |
| `staff` | Read WhatsApp threads, chat history, own profile |
| `patient` | Own WhatsApp thread, own chat history, own profile |

Roles are stored in `user_roles` (many-to-many). A user can hold multiple roles.

---

## AI Provider Abstraction

All AI calls go through `services/ai.ts`. Never call provider SDKs directly.

```
AI_PROVIDER=groq      → uses groq-sdk (default, installed)
AI_PROVIDER=openai    → uses openai (install: pnpm --filter @workspace/api-server add openai)
AI_PROVIDER=anthropic → uses @anthropic-ai/sdk (install the package)
```

Switch providers by changing two env vars. Zero code changes.

---

## Database Migrations

Migrations live in `lib/db/migrations/` as plain SQL files.

**To apply:**
1. Open Supabase Dashboard → SQL Editor
2. Run `0001_initial_schema.sql`
3. Run `0002_rls_policies.sql`

All statements are idempotent (safe to re-run).

---

## Audit Logging

Every important action writes a row to `audit_logs` via `services/audit.ts`.

- Uses `service_role` key — bypasses RLS so it always succeeds
- Fire-and-forget — never blocks the HTTP response
- Patients can read only their own logs; admins can read all

**Convention for action names:** `resource.verb`
Examples: `whatsapp.send`, `chat.deleted`, `user.role_granted`, `ai.chat_request`

---

## Environment Variables

All env var access goes through `src/config/index.ts`.

| Variable | Required | Description |
|---|---|---|
| `SESSION_SECRET` | ✅ | Express session signing key |
| `SUPABASE_URL` | ✅ | Supabase project URL |
| `SUPABASE_ANON_KEY` | ✅ | Public Supabase key |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Server-only Supabase key (never expose to client) |
| `TWILIO_ACCOUNT_SID` | optional | Twilio account |
| `TWILIO_AUTH_TOKEN` | optional | Twilio secret |
| `TWILIO_WHATSAPP_FROM` | optional | Sender number e.g. `whatsapp:+14155238886` |
| `AI_PROVIDER` | optional | `groq` \| `openai` \| `anthropic` (default: `groq`) |
| `AI_MODEL` | optional | Model name (default: `llama-3.3-70b-versatile`) |
| `GROQ_API_KEY` | optional* | Required when AI_PROVIDER=groq |
| `DATABASE_URL` | optional | Postgres connection string for Drizzle |
