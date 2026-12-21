# AGENTS.md

High-signal context for this repo. Verify against `package.json` / workflows before changing commands.

## Layout (npm workspaces)

- Root `package.json` declares workspaces `apps/*`; packages are `@call-calendar/backend` and `@call-calendar/frontend`. Root scripts only fan out via `npm run <script> --workspaces --if-present` — there is no root `build` or `format` script.
- Backend entry: `apps/backend/src/index.ts` → `buildApp(db)` in `src/app.ts`. Route modules live in `src/routes/*.ts` and self-register via `register*Routes(app, db)` (health, meeting types, slots, bookings). Env config: `src/config.ts`; DB: `src/db.ts`.
- Frontend (Next.js App Router) entry: `apps/frontend/src/app/layout.tsx` renders shared `Navigation`; pages are `app/page.tsx`, `app/admin/page.tsx`, `app/book/page.tsx`. `/admin` and `/book` are async Server Components that read data via the server-only helper `src/lib/api.ts` (an adapter over the generated SDK), pass props to client components `src/components/admin-client.tsx` / `src/components/book-flow.tsx`, and mutate through Server Actions in `src/lib/actions.ts` (`revalidatePath('/book')` and `/admin`, errors via `useActionState`). Shared nav: `src/components/navigation.tsx`; API URL config: `src/lib/api-url.ts`; owner timezone/horizon: `src/lib/schedule.ts`, `src/lib/horizon.ts`; Luxon formatters: `src/lib/format.ts`; action state types: `src/lib/action-state.ts`. Path alias `@/*` → `./src/*`.
- API contract: `api/main.tsp` is the TypeSpec source of truth; `api/tspconfig.yaml` configures emitters. Committed generated artifacts: `api/openapi.json` (OpenAPI 3.1) and `apps/frontend/src/generated/api-client/**` (TypeScript SDK). The frontend consumes the SDK only through `apps/frontend/src/lib/api.ts`.
- `README.md` and `requirements.md` are the product spec (owner/guest roles, 14-day horizon, US/Eastern 9–18, no auth). `Dockerfile` is a single multi-stage image running Next.js (:3000) and API (:3001) via `scripts/start.mjs`; `npm run build` then `npm start` runs the same production build locally.

## Setup / toolchain

- Node 26.12.1 (`.nvmrc`) and npm 11.20.0 (`packageManager`/engines) are pinned; `.npmrc` sets `save-exact=true`. Use `npm ci`, not `npm install`; CI pins npm globally then runs `npm ci`.
- Backend uses built-in `node:sqlite` (`DatabaseSync`) — no SQLite npm dependency; requires Node 26. `DATABASE_PATH=:memory:` is special-cased for tests.
- Backend is ESM (`"type": "module"`, `module: NodeNext`): relative imports in `.ts` files must use `.js` extensions, e.g. `import { buildApp } from './app.js'`.
- `tsconfig.base.json` is strict (`noUncheckedIndexedAccess`, `noFallthroughCasesInSwitch`, `noImplicitOverride`) and applies to both packages.

## Commands

- `npm run dev` — starts both apps concurrently (frontend :3000, backend :3001). Single app: `npm run dev --workspace=apps/backend` (or `apps/frontend`).
- `npm run build` — builds both workspaces (`dist/` and `.next/`); `npm start` — starts both production processes via `scripts/start.mjs`.
- `npm run api:generate` — compiles `api/main.tsp` with TypeSpec and regenerates both `api/openapi.json` and `apps/frontend/src/generated/api-client/**` in one command.
- `npm run api:check` — reruns generation and fails if the committed generated artifacts differ; also run as a dedicated CI step.
- `npm run check` — canonical verification, ordered `api:check → lint → typecheck → test → test:e2e`; CI (`.github/workflows/check.yml`) installs Playwright Chromium, runs an explicit `npm run api:check` step and then `npm run check` on every push/tag. Run it before finishing.
- `npm run lint` (ESLint + `prettier --check`), `npm run typecheck`, `npm test` — each fans out across workspaces. `npm run test:e2e` builds both workspaces and runs Playwright against the production build with a temporary SQLite DB (`apps/frontend/e2e/**`, ports 3100/3101 by default, Chromium must be installed via `npm exec --workspace=apps/frontend playwright -- install chromium`).
- Formatting is per-workspace only: `npm run format --workspace=apps/backend` (or `apps/frontend`). No root `format` script.
- Single test file: `npm test --workspace=apps/backend -- test/health.test.ts` (frontend: `npm test --workspace=apps/frontend -- test/book-flow.test.tsx`). Vitest config: backend `environment: 'node'`, frontend `environment: 'jsdom'`; tests live in `test/**/*.test.{ts,tsx}`. Backend HTTP tests share helpers in `apps/backend/test/helpers.ts`; frontend tests are minimal component tests with props and mocked Server Actions (URL/horizon helpers have small unit tests), while API network contracts live in backend HTTP tests.

## Env / config

- Backend (`apps/backend/src/config.ts`): `HOST` (default `127.0.0.1`), `PORT` (3001), `DATABASE_PATH` (`data/calendar.sqlite`), `OWNER_TIMEZONE` (`America/New_York`), `WORKING_HOURS_START` (`09:00`), `WORKING_HOURS_END` (`18:00`).
- Production supervisor (`scripts/start.mjs` + `scripts/start-config.mjs`): `PORT` is the external frontend port (default 3000); `API_PORT` is the internal backend port (default 3001) passed to the backend as `PORT`. The frontend receives `NEXT_PUBLIC_API_URL=http://localhost:<API_PORT>` unless explicitly set. Resolved ports must differ; unit tests live in `scripts/start-config.test.mjs` and run from the root `npm test`.
- Frontend (`apps/frontend/src/lib/api-url.ts`): `NEXT_PUBLIC_API_URL` (default `http://localhost:3001`), normalized by `getApiUrl()`. It is read on the server from `process.env` at request time (runtime env wins), with the build-time value baked via `next.config.ts` `env` as fallback; the browser never reads it and there is no window config script. `apps/frontend/src/lib/schedule.ts` also reads `OWNER_TIMEZONE` (`America/New_York` default) on the server for the guest horizon and owner-timezone display. `.env*` is gitignored except `.env.example` (none committed).

## Workflow / commits

- Create an issue for every feature or bugfix before starting work.
- Branch off `main` with the issue number in the name, e.g. `42-add-slot-booking`; submit changes via a merge request — don't push directly to `main` (the default branch).
- Use Conventional Commits and reference the issue: `<type>(optional scope): <description> (#<issue>)`, e.g. `feat: add slot booking (#42)`, `fix(api): handle empty slot list (#42)`, `docs: update requirements (#42)`. Typical types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`.
- Make sure `npm run check` passes before opening the MR — CI runs on pushes to every branch.

## Gotchas / do not break

- `apps/frontend/AGENTS.md` is auto-generated by `next dev`: don't delete it, and don't leave it as an uncommitted change. Next.js 16 has breaking changes — read `apps/frontend/node_modules/next/dist/docs/` before writing frontend code (details in that file).
- ADR 0003 is binding: client components must not call the API; reads happen in Server Components via `src/lib/api.ts` (`server-only` adapter over the generated SDK with no HTTP caching), mutations in Server Actions that revalidate `/book` and `/admin`. Use Luxon for all instant formatting and keep server-side owner-timezone calendar calculations out of client render code.
- API changes go through TypeSpec: edit `api/main.tsp`, run `npm run api:generate`, then update backend routes and the frontend adapter in `apps/frontend/src/lib/api.ts`. Never hand-edit `api/openapi.json` or anything under `apps/frontend/src/generated/api-client/**`; `npm run api:check` (and CI) fails if they drift. Contract tests in `apps/backend/test/contract.test.ts` validate server responses against the generated OpenAPI document. `apps/frontend/src/generated/**` is ignored by ESLint/Prettier; the generation script applies a small `noUncheckedIndexedAccess` normalization to the emitted SDK.
- `next-env.d.ts` and `tsconfig.tsbuildinfo` are generated — don't hand-edit them.
- `.github/workflows/hexlet-check.yml` is Hexlet's test harness: never delete or edit it, and don't rename the repo. `.github/workflows/check.yml` is the project's own check.
- UI copy is Russian and tests assert exact Russian strings (e.g. nav labels) — keep new copy consistent.
- GitHub MCP вызывается через `execute` как `tools.github.*`; `issue_write`/`issue_read` всегда требуют `method`, а `execute` не откатывает уже выполненные вызовы при ошибке — правила и частые ошибки см. в `docs/agents/issue-tracker.md`.

## Agent skills

### Issue tracker

Issue и spec хранятся в GitHub Issues этого репозитория; для работы используется GitHub MCP (`github.*`), не `gh`. См. `docs/agents/issue-tracker.md`.

### Triage labels

Пять канонических ролей: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. См. `docs/agents/triage-labels.md`.

### Domain docs

Репозиторий с одним контекстом: `GLOSSARY.md` в корне и `docs/adr/`. См. `docs/agents/domain.md`.
