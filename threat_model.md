# Threat Model

## Project Overview

AI Career Suite is a public-facing mobile and web application that sends user-supplied resume text, resume images, job descriptions, and job-posting URLs from an Expo client to an Express API. The backend performs AI-powered career analysis with Anthropic and also fetches remote job pages on behalf of users. The production security focus is therefore the public API surface, outbound server fetch behavior, and protection of paid AI capacity and user career data.

## Assets

- **Paid AI capacity and API credentials** — Anthropic API access is a billable backend resource. Abuse of public endpoints can directly consume credits and degrade service availability.
- **User career data** — resumes, cover letters, background details, and job descriptions may contain sensitive personal and employment information.
- **Server network position** — the API server can make outbound network requests. If attacker-controlled destinations are allowed, that network position becomes an asset because it can be abused to probe internal or otherwise unreachable resources.
- **Mobile subscription state and business controls** — paid-vs-free gating affects who can consume expensive backend functionality and how much untrusted traffic the backend must absorb.

## Trust Boundaries

- **Client to API** — all mobile and web client input is untrusted. The API must authenticate, authorize, validate, and rate-limit requests instead of relying on UI checks.
- **API to Anthropic** — the server sends user content to Anthropic with a secret API key. Public abuse of this boundary can cause direct cost and availability impact.
- **API to arbitrary remote URLs** — `/api/career/fetch-job` causes the server to fetch a user-supplied URL. This is a high-risk SSRF boundary because the server's network access differs from the attacker’s network access.
- **Client local state to business enforcement** — AsyncStorage and client-side RevenueCat state are under the user’s control and cannot be treated as authoritative security controls for backend usage limits.
- **Production vs dev-only artifacts** — `artifacts/mockup-sandbox` is considered dev-only and should normally be ignored unless production reachability is proven.

## Scan Anchors

- Production entry points: `artifacts/api-server/src/index.ts`, `artifacts/api-server/src/app.ts`, `artifacts/api-server/src/routes/`, `artifacts/mobile/server/serve.js`, `artifacts/mobile/app/_layout.tsx`
- Highest-risk code area: `artifacts/api-server/src/routes/career.ts`
- Public surfaces: `POST /api/career/analyze`, `POST /api/career/fetch-job`, `GET /api/healthz`, landing/manifest routes in `artifacts/mobile/server/serve.js`
- Authenticated/admin surfaces: none currently implemented on the backend
- Dev-only area to usually ignore: `artifacts/mockup-sandbox/`

## Threat Categories

### Spoofing

The current backend exposes public API routes without a server-side identity layer. If the product intends to differentiate free, subscribed, or trusted callers, the API must make those decisions using verifiable server-side signals rather than client-controlled state.

### Tampering

All client-supplied fields, including resume text, job descriptions, image payloads, and remote URLs, cross directly into privileged backend actions. The system must validate request shape and enforce destination restrictions before using those inputs to drive outbound fetches or expensive AI operations.

### Information Disclosure

The application handles sensitive career data and also performs server-side fetching of attacker-chosen URLs. The backend must not disclose internal network resources, secrets, or third-party response content through those fetches, error messages, or AI extraction results.

### Denial of Service

The most relevant availability risk is abuse of public AI and fetch endpoints. The service must enforce server-side quotas, rate limits, and practical request-size limits so anonymous callers cannot exhaust paid model capacity or tie up outbound fetch resources.

### Elevation of Privilege

This project currently has no backend role model, so the key privilege-escalation risk is indirect: treating client-local subscription or usage state as if it were an authorization control for privileged backend work. Any premium or high-cost action must be enforced on the server with trusted entitlement data.
