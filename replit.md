# AI Career Suite

A mobile app that helps users land jobs faster with AI-powered resume analysis, cover letter writing, and ATS optimization.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/mobile run dev` — run the Expo mobile app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- Required env: `ANTHROPIC_API_KEY` or `AI_INTEGRATIONS_ANTHROPIC_BASE_URL` + `AI_INTEGRATIONS_ANTHROPIC_API_KEY`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile: Expo (React Native) with expo-router
- API: Express 5
- AI: Anthropic claude-sonnet-4-6 via `@anthropic-ai/sdk`
- DB: PostgreSQL + Drizzle ORM (available, not yet used)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `artifacts/api-server/src/routes/career.ts` — AI analysis endpoint
- `artifacts/mobile/app/(tabs)/index.tsx` — main mobile screen
- `artifacts/mobile/constants/colors.ts` — design tokens (dark gold theme)

## Architecture decisions

- API server uses `@anthropic-ai/sdk` directly (not through workspace lib) so esbuild can bundle it cleanly
- Anthropic client falls back from AI Integrations env vars to `ANTHROPIC_API_KEY` secret
- Mobile app uses no tab bar — single-screen tool with in-screen mode switching
- All three career tools (Resume, Cover Letter, ATS) share one endpoint with a `mode` param

## Product

Three AI-powered career tools in a dark, focused mobile UI:
1. **Resume Analyzer** — match score, strengths, gaps, bullet rewrites, missing keywords
2. **Cover Letter Writer** — personalized cover letter from background + job description
3. **ATS Optimizer** — ATS score, keyword gaps, format issues, top fixes

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Run `pnpm --filter @workspace/api-spec run codegen` after any OpenAPI spec change before touching mobile hooks
- Do NOT add workspace TypeScript libs with direct `./src/index.ts` exports to esbuild bundles — use regular npm packages instead

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
