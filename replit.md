# Nexus — Multi-Agent Startup Analyzer

A multi-agent AI platform where users submit a startup idea and 5 sequential AI agents produce a comprehensive business intelligence report with investment scoring.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/startup-analyzer run dev` — run the frontend (port 21127)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `OPENAI_API_KEY` — OpenAI API key for agent calls

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- AI: OpenAI SDK (gpt-4o-mini)
- Frontend: React + Vite + Tailwind CSS + shadcn/ui

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all API contracts)
- `lib/db/src/schema/analyses.ts` — Drizzle schema for analyses table
- `artifacts/api-server/src/lib/agents.ts` — 5-agent orchestration logic
- `artifacts/api-server/src/routes/analyses.ts` — analysis CRUD + SSE run endpoint
- `artifacts/startup-analyzer/src/` — React frontend

## Architecture decisions

- Agents run sequentially (each feeds context to the next) via direct OpenAI SDK calls — no external agent framework needed
- SSE streaming (`POST /api/analyses/:id/run`) sends real-time agent progress to the frontend
- Analysis state is persisted to PostgreSQL at each agent step so status is resumable
- Frontend polls `/api/analyses/:id/status` every 2s as SSE fallback
- Score/verdict parsed from structured output at top of Investor agent response

## Product

- 5 AI agents: Market Research, Competitor Analysis, Financial, Risk Analysis, Investor (Decision)
- Each agent builds on previous agents' context
- Investment score 0-100, Go/No-Go/Maybe verdict, funding recommendation
- History dashboard with stats across all analyses
- Live streaming progress with per-agent status indicators

## User preferences

- No external agent frameworks (CrewAI/AutoGen) — implemented directly with OpenAI SDK
- Uses OPENAI_API_KEY secret for LLM calls

## Gotchas

- After any schema change in `lib/db/src/schema/`, run `pnpm run typecheck:libs` before checking api-server types
- The SSE endpoint `/api/analyses/:id/run` keeps the connection open until all agents complete
- `pnpm --filter @workspace/db run push` must be run after schema changes

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
