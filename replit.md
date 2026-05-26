# Healthcare Communication Platform

A full-stack healthcare communication platform with AI chat, WhatsApp bot (Twilio), role-based access control, and an admin dashboard for clinical staff. Offline-first PWA — works on phones, tablets, touchscreen laptops, and BOOX e-ink Android devices.

---

# Official AI Mascot — Dr. Springy

The app uses **Dr. Springy** as the official global AI assistant mascot.

**Appearance (FINAL — do not redesign):**
- Springbok (South African antelope) character
- Black/dark aviator-style sunglasses
- White medical coat with teal scrubs and 3-quarter pants
- Stethoscope around neck, name badge: "DR. SPRINGY — AI MEDICAL ASSISTANT"
- Professional proportions — friendly but trustworthy appearance
- Source image: `artifacts/web/public/dr-springy.png` — treat as permanent asset

**Behaviour:**
- Floats globally above the UI on every page (draggable, remembers position)
- Tapping the mascot toggles between idle → bubble → expanded modes
- `hcp:open-chat` custom event opens the bubble (fired by the bottom nav Chat tab)
- Never listens in the background — mic activates only on user tap
- Context-aware: reads the current route and passes page context to the AI system prompt
- Offline-capable: queues messages when offline, syncs on reconnect
- Position saved to `localStorage` under key `dr-springy-pos`

**Components:**
- `artifacts/web/src/components/DrSpringy.tsx` — main wrapper (drag, chat modes, scene management)
- `artifacts/web/src/components/DrSpringyCharacter.tsx` — pure SVG animated character

**DrSpringy.tsx:**
- 3 modes: `idle` → `bubble` → `expanded`
- Voice via Web Speech API; falls back silently to text input
- Drag via pointer capture (touch + mouse)
- Panel flips left/right based on X position to stay on screen
- Scene state drives character animation (see below)

**DrSpringyCharacter.tsx:**
- 3 scenes: `desk_idle` | `desk_busy` | `sleeping`
- `desk_idle` — sitting at desk, head slowly looks left/right, hand occasionally taps, monitor visible
- `desk_busy` — writing with pen, head tilts forward, pen + ink lines animate on paper
- `sleeping` — lying on hospital bed, ZZZ bubbles float up, chest breathing animation
- Scene transitions: `isAiPending` → busy; `mode=idle` → random sleep timer (25–55s on, 20–40s off)
- All SVG keyframes defined in `<defs><style>` inside the component
- E-ink mode: global `[data-eink="true"] * { animation: none !important }` kills all SVG animations automatically
- Displayed size: 130×163 px; SVG viewBox `0 0 160 200`

---

# MASTER RULES — Read before every session

## Core Principles
- Build slowly, safely, and modularly.
- Never rewrite large sections unnecessarily — fix isolated problems instead.
- Protect working features at all times.
- Explain what is changing, what the risks are, and what to test before every major change.
- Project must always be handover-ready for another developer.
- Prioritize: **stability → maintainability → scalability → simplicity**.

## Never
- Expose secrets in frontend code, public repos, or client-side scripts
- Remove or break working features without explicit permission
- Hard-code provider logic (AI, WhatsApp, DB) into core app systems
- Tightly couple systems that should stay modular
- Place `process.env` calls outside of `src/config/index.ts`

## Always
- Read `replit.md` before generating code
- Build modularly with clean separation of concerns
- Keep every feature usable on touch-only devices
- Keep every interactive element ≥ 44×44 px
- Support offline-first for all writes and reads
- Keep e-ink compatibility in mind (no animations, no hover-only, minimal redraws)
- Update `replit.md` when conventions or architecture change

---

# Tech Stack

## Frontend
- **Framework:** React + Vite (TypeScript 5.9 strict)
- **Styling:** Tailwind CSS v4
- **Routing:** Wouter
- **Data fetching:** React Query + Orval-generated hooks (from OpenAPI spec)
- **Offline/PWA:** Dexie.js (IndexedDB), service worker (`sw.js`), sync queue
- **State:** React context for global concerns (EinkModeProvider); no global state library

## Backend
- **Runtime:** Node.js 24, Express 5
- **Validation:** Zod v4
- **Logging:** Pino (`req.log` in routes, `logger` elsewhere — never `console.log`)
- **DB:** Supabase (PostgreSQL) + Drizzle ORM + Row Level Security
- **Auth:** Supabase JWT + custom RBAC middleware
- **Messaging:** Twilio WhatsApp (modular — provider must stay swappable)
- **AI:** Provider-agnostic adapter — currently Groq / Llama 70B; must remain swappable to OpenAI, Anthropic, or local Llama with no rewrites

## Monorepo
- pnpm workspaces, Node 24, TypeScript 5.9
- API codegen: Orval — OpenAPI spec → React Query hooks + Zod schemas

---

# Environment Variables

All secrets in **Replit Secrets only** — never hardcoded anywhere.

| Variable | Required | Description |
|---|---|---|
| `SESSION_SECRET` | ✅ | Express session signing key |
| `SUPABASE_URL` | ✅ | Supabase project URL |
| `SUPABASE_ANON_KEY` | ✅ | Public Supabase key |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Server-only — never import in frontend |
| `GROQ_API_KEY` | ✅ (default AI) | Required when `AI_PROVIDER=groq` |
| `TWILIO_ACCOUNT_SID` | optional | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | optional | Twilio auth token |
| `TWILIO_WHATSAPP_FROM` | optional | Sender e.g. `whatsapp:+14155238886` |
| `AI_PROVIDER` | optional | `groq` \| `openai` \| `anthropic` (default: `groq`) |
| `AI_MODEL` | optional | Model name (default: `llama-3.3-70b-versatile`) |

---

# Run & Operate

```bash
pnpm --filter @workspace/api-server run dev   # API server (port 5000)
pnpm --filter @workspace/web run dev          # Frontend (port 3000)
pnpm run typecheck                            # Full typecheck across all packages
pnpm run build                                # Typecheck + build all packages
pnpm --filter @workspace/api-spec run codegen # Regenerate API hooks and Zod schemas
pnpm --filter @workspace/db run push          # Push DB schema changes (dev only)
```

---

# Where Things Live

```
artifacts/api-server/src/
  config/        ← ALL env var access lives here — never use process.env elsewhere
  middleware/    ← auth.ts, rbac.ts, audit.ts
  routes/        ← Thin HTTP handlers only — no business logic
  services/      ← ai.ts, supabase.ts, twilio.ts, audit.ts
  types/         ← express.d.ts (extends Request with user/roles)

artifacts/web/src/
  lib/
    offline-db.ts  ← Dexie DB singleton (hcp-offline), all IndexedDB access
    sync.ts        ← processQueue(), SYNCED_TTL=30s, MAX_ATTEMPTS=5
    eink.tsx       ← EinkModeProvider + useEinkMode hook (context)
    device.ts      ← getDeviceId() — stable per-device UUID
  hooks/
    useOffline.ts         ← isOnline, queueCount, isSyncing, recentlySynced, triggerSync
    useOfflineMutation.ts ← queue-backed mutation (online→direct; offline→IndexedDB)
    useOfflineQuery.ts    ← cache-backed query with TTL snapshot fallback
    usePendingQueue.ts    ← reads sync queue; counts by status
  components/
    Layout.tsx           ← app shell; bottom nav (phones); E-ink toggle in header
    AiAssistant.tsx      ← fullscreen on mobile, floating on sm+; listens hcp:open-chat
    OfflineBanner.tsx    ← 4-state: offline / syncing / synced / error
    SyncBadge.tsx        ← inline status: pending / error / conflict / synced
    CachedDataBanner.tsx ← shows stale data age + refresh button

artifacts/web/public/
  sw.js          ← Service worker: cache-first for assets, network-first for /api
  manifest.json  ← PWA manifest (id, display_override, orientation: any, shortcuts)

lib/
  api-spec/openapi.yaml    ← API source of truth — CHANGE THIS FIRST before any route
  db/src/schema/           ← One Drizzle file per table
  db/migrations/           ← SQL files; run in Supabase SQL editor in order

docs/
  architecture.md ← Full architecture reference
  handover.md     ← New developer onboarding guide
```

---

# Database Migrations

Run in Supabase Dashboard → SQL Editor, in this order:
1. `lib/db/migrations/0001_initial_schema.sql`
2. `lib/db/migrations/0002_rls_policies.sql`
3. `lib/db/migrations/0003_offline_fields.sql` ← adds `device_id`, `sync_status`, `deleted_at`

**Migration rules:**
- Never manually break schemas
- Always write new migrations as additions (ALTER TABLE, not DROP + recreate)
- Maintain rollback capability
- Never delete user data automatically without confirmation

---

# Roles & Access

| Role | Access |
|---|---|
| `admin` | Full access to everything |
| `doctor` | Read WhatsApp threads, chat history |
| `staff` | Read WhatsApp threads, chat history |
| `patient` | Own thread and chat history only |

---

# Architecture Decisions

- **Contract-first API** — update `openapi.yaml` before writing route code; run codegen after
- **Thin routes** — all business logic lives in `services/`; routes only parse and delegate
- **Provider abstraction** — AI, WhatsApp, DB all swappable via env vars; no vendor lock-in
- **RLS at DB layer** — security enforced even if middleware has a bug (defense in depth)
- **Audit trail** — `audit_logs` is append-only; rows are never updated or deleted
- **Config module** — all `process.env` access centralized in `src/config/index.ts`
- **Offline-first** — every write goes through `useOfflineMutation`; reads use `useOfflineQuery`
- **Conflict resolution** — last-write-wins via `client_updated_at`; server 409 → `sync_status: 'conflict'`
- **E-ink mode** — `EinkModeProvider` sets `data-eink="true"` on `<html>`; CSS kills all transitions/animations/shadows; stored in localStorage; auto-detects `prefers-reduced-motion`

---

# Coding Conventions — Server

- No `process.env` anywhere — only `src/config/index.ts`
- No `console.log` — `req.log` in routes, `logger` elsewhere
- No direct SDK calls in routes — always go through `services/`
- Sensitive endpoints always need `requireAuth` + `requireRole()` in that order
- `audit("resource.action")` middleware on every tracked write
- API types come from codegen only — never handwritten

---

# Coding Conventions — Frontend / UI

- **Every write** → `useOfflineMutation` — never raw `fetch` in event handlers
- **Every read** → `useOfflineQuery` or codegen React Query hook
- **Touch targets** — all interactive elements ≥ 44×44 px (global CSS in `index.css`)
- **No hover-only** — every `hover:` feedback class must also have an `active:` counterpart
- **Animations** — global CSS in `index.css` handles `prefers-reduced-motion` and `[data-eink="true"]`; new components don't need per-component checks
- **Polling** — `refetchInterval: isEink ? 60_000 : 5_000` for any live-updating query
- **New pages** — add to `NAV_LINKS` in `Layout.tsx` with a Lucide icon; appears automatically in both desktop header nav and mobile bottom bar
- **Scroll containers** — add `scroll-touch` CSS class for iOS momentum scrolling
- **`SyncStatus` type** — `'pending' | 'error' | 'conflict' | 'synced'`; use `SyncBadge` for inline display

---

# Offline Infrastructure

## IndexedDB stores (Dexie — `hcp-offline` DB, version 1)

| Store | Primary key | Indexed | Purpose |
|---|---|---|---|
| `messages` | `id` | `sessionId, timestamp` | AI chat history per session |
| `queue` | `id` | `type, sync_status, client_updated_at` | Sync queue for all CUD operations |
| `cache` | `key` | `timestamp` | TTL snapshots of API responses |

## Sync queue lifecycle
1. User takes action → `enqueue()` with `sync_status: 'pending'`
2. `processQueue()` runs on reconnect or manual trigger
3. **Success** → `sync_status: 'synced'`, `synced_at: now` → visible for 30 s → auto-deleted
4. **HTTP 409** → `sync_status: 'conflict'` → user must dismiss manually
5. **Other error** → `sync_status: 'error'`, `attempts++` → retried up to `MAX_ATTEMPTS = 5`

## Adding a new offline-capable action
1. Use `useOfflineMutation` in the component — provide `onlineAction` and `offlineQueue`
2. The hook handles online/offline branching automatically
3. No other changes needed — sync queue, banner, and badge system pick it up automatically

---

# UI / Responsive Design

## Breakpoints

| Width | Device class | Navigation | AI chat entry |
|---|---|---|---|
| `< 640px` | Phones | Fixed bottom tab bar (4 tabs) | Bottom nav "Chat" tab |
| `640px+` | Tablets, laptops, desktop | Top header nav | Floating FAB (bottom-right) |
| `768px+` | Larger tablets | Top header nav | Floating panel, 480 px wide |

## Bottom navigation (phones only)
- Fixed at bottom, 52 px tall minimum per tab
- Tabs: **Home · Contact · Admin · Chat**
- Active tab highlighted in primary blue
- Chat tab fires `window.dispatchEvent(new CustomEvent("hcp:open-chat"))`
- `AiAssistant.tsx` listens for this event — do not remove that listener
- Content area has `pb-24` clearance so nothing hides behind it
- Footer hidden on phones (`hidden sm:flex`)

## E-ink mode
- Toggle: Contrast icon button (top-right header, always visible)
- Stored in `localStorage`; auto-detects `prefers-reduced-motion: reduce` on first visit
- CSS selector `[data-eink="true"]` kills transitions, animations, shadows, backdrop-blur with `!important`
- Hook: `useEinkMode()` from `@/lib/eink` → `{ isEink, toggle }`
- Context: `EinkModeProvider` wraps entire app in `App.tsx`
- BOOX devices: enable `prefers-reduced-motion` in Android Accessibility → auto-activates

## Touch rules
- 44×44 px minimum (global CSS enforces this)
- Icon buttons and dismiss buttons: explicit `min-h-[44px] min-w-[44px] flex items-center justify-center`
- Tab triggers: `min-h-[48px]` override on `TabsTrigger`
- Every `hover:` state must have matching `active:` state
- No hover-only tooltips or menus

---

# User Preferences

- Clean architecture — no vendor lock-in anywhere
- All secrets via Replit Secrets only, never hardcoded
- Project must be handover-ready at all times (see `docs/handover.md`)
- Mobile/tablet app planned later — build web + API to support it now
- Primary offline target: BOOX Go 6 (e-ink Android tablet) — minimize redraws, no animations
- Touch-first UI — fully usable without mouse or keyboard
- WhatsApp via Twilio only (official API) — no unofficial hacks

---

# Gotchas

- Run `pnpm --filter @workspace/api-spec run codegen` after every OpenAPI spec change
- `SUPABASE_SERVICE_ROLE_KEY` is server-only — never import `services/supabase.ts` in frontend
- `requireRole()` must always follow `requireAuth` — it expects `req.user` to be set
- Audit log writes use `service_role` key so RLS never blocks them
- esbuild externalizes `openai` and `@anthropic-ai/sdk` — install them when switching providers
- Dexie DB is named `hcp-offline` — old `healthcare-offline` (idb) DB was abandoned, don't reference it
- `getQueueCount()` excludes `synced` entries — only counts items needing attention
- `processQueue()` is called automatically on the `online` window event via `useOffline`
- `[data-eink="true"]` CSS uses `!important` throughout — don't fight it with inline styles
- Bottom nav Chat tab uses a custom event — `AiAssistant.tsx` listener must not be removed
- FAB is `hidden sm:flex` — invisible on phones by design (bottom nav handles it)

---

# Pointers

- Full architecture reference: `docs/architecture.md`
- New developer onboarding: `docs/handover.md`
- Monorepo structure details: `.local/skills/pnpm-workspace/SKILL.md`
