# CivicFlow

A full-stack civic governance web app where citizens submit complaints (text or image), Gemini AI analyzes and scores them, duplicate detection merges similar complaints, and officials get a smart prioritization dashboard.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/civic-complaints run dev` — run the frontend (port assigned by workflow)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL`, `GEMINI_API_KEY`, `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Auth: Replit Auth (OpenID Connect + PKCE) via `lib/replit-auth-web`
- AI: Google Gemini via `@google/genai`
- Maps: Leaflet (dynamic import to avoid SSR issues)

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for the API contract
- `lib/db/src/schema.ts` — DB schema (complaints, users, sessions tables)
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `lib/api-zod/src/index.ts` — generated Zod validation schemas
- `lib/replit-auth-web/` — Replit Auth React hook (`useAuth`)
- `artifacts/api-server/src/routes/` — API route handlers
- `artifacts/api-server/src/lib/auth.ts` — session management, OIDC helpers
- `artifacts/civic-complaints/src/` — React frontend (Vite)
- `artifacts/civic-complaints/src/components/location-map.tsx` — Leaflet map picker

## Architecture decisions

- Contract-first: OpenAPI spec drives all codegen (Zod schemas + React Query hooks). Never edit generated files.
- `@google/*` packages must NOT be externalized in esbuild (they use ESM-only exports).
- Replit Auth uses PKCE flow; session stored in PostgreSQL `sessions` table.
- Leaflet is dynamically imported (`import("leaflet")`) to avoid SSR/bundle issues; component renders only client-side.
- `AuthUserEnvelope.user` is nullable in the OpenAPI spec (`oneOf: [AuthUser, null]`) so unauthenticated requests don't throw Zod errors.

## Product

- **Dashboard**: Real-time overview with critical issue counts, department workload chart, and top critical complaints
- **Submit Issue**: Form with Gemini AI auto-fill (title, category, severity, department), image upload, and interactive Leaflet map for pinpointing location
- **All Complaints**: Filterable list sorted by priority score
- **Complaint Detail**: Full detail view with status management, duplicate detection, map view of location, upvoting
- **My Reports**: Authenticated users see their own complaint history
- **Auth**: Replit login/logout in sidebar; "My Reports" nav item only shown when authenticated

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After editing the OpenAPI spec, always run `pnpm --filter @workspace/api-spec run codegen` before rebuilding the API server.
- `@google/genai` must not be externalized in `artifacts/api-server/build.mjs` — remove any `@google/*` from the externals list.
- Mobile auth routes (`/mobile-auth/*`) were removed from `auth.ts` — those Zod types are not generated from this spec.
- Run `pnpm --filter @workspace/db run push` after modifying `lib/db/src/schema.ts`.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
