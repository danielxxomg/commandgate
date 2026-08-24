# PRD — commandgate

| | |
|---|---|
| **Product** | commandgate |
| **Repo** | `github.com/danielxxomg/commandgate` |
| **Status** | Approved for implementation |
| **Version** | 1.0 (PRD baseline) |
| **Date** | 2026-08-24 |
| **Author** | danielxxomg (with AI-assisted research: local CLI reverse-map, reference-repo dissection, market scan) |
| **License target** | MIT |

---

## 1. Executive Summary

**commandgate** is a self-hosted gateway that turns a [Command Code](https://commandcode.ai) plan into standard OpenAI- and Anthropic-compatible API endpoints, so any coding CLI or agent (OpenCode, pi.dev, Codex-style tools, editors, scripts) can use those models in one line of configuration.

Two pillars differentiate it:

1. **Zero-friction connection** — `npx commandgate`, point your CLI's base URL at it, done. Model catalog is generated automatically from Command Code's public provider endpoint; no hand-maintained `models.json` ever.
2. **Account Pool + Credibility Engine** — rotate N of *your own* Command Code API keys with adaptive pacing, error-classified cooldowns, budget-aware routing, and anti-burst behavior designed to keep accounts healthy and inside the provider's expectations.

Built with TypeScript on Bun. Distributed via npm (`npx commandgate`) and Docker (GHCR). Public open source, MIT.

## 2. Problem Statement

Command Code (npm `command-code`, by commandcode.ai) is a coding-agent CLI whose subscription unlocks a multi-vendor model catalog (Claude, GPT, Kimi, GLM, Qwen, DeepSeek, Gemini lines — 58+ models verified 2026-08-24). Users of other CLIs want access to those models, and the ecosystem evidence shows unmet demand:

- `brent-weatherall/opencode-commandcode-provider` (45★) accumulates **14 unmerged PRs since May 2026**, six of them solely begging for a non-stale model catalog (#19, #13, #9, #6, #5, #1); its `models.json` requires a maintainer to scrape the minified CLI bundle.
- Its reliability gaps are structural: zero HTTP retries (issue #8: upstream 503s crash user sessions), silent SSE error swallowing (PR #11), no thinking-level control (issue #18), plugin wiring breakage across opencode V1/V2 contracts (issue #2, PR #15).
- The generic gateway market (CLIProxyAPI 48.6k★, sub2api 39.2k★, claude-code-router 36.9k★) does not own two niches our research identified as underserved: **zero-config automatic model catalogs** for this provider and **first-class credential health / "account safety"** marketed honestly.
- Command Code already ships an official Provider API — but as raw endpoints with per-key limits, no pooling, no rotation, no client ergonomics. Nobody has wrapped it properly.

**The gap:** a standalone server (the deployment shape users love in fx-gateway-proxy) aimed at Command Code's official upstream, solving exactly the six problems its community has been begging for.

## 3. Goals / Non-Goals

### Goals
- G1. Connect any OpenAI- or Anthropic-wire client to Command Code models in under 60 seconds from zero install to first streamed token.
- G2. Automatic model catalog: live from the public `/provider/v1/models` endpoint; never require users to edit model lists.
- G3. Multi-account pool over the operator's own keys with rotation, per-account health stats, and hot config reload.
- G4. Credibility Engine v1: pacing, anti-burst, error-classified cooldowns, and budget-aware routing that keeps usage patterns clean.
- G5. Production hygiene: masked secrets everywhere, structured errors propagated through SSE, real observability (`/health`, `/stats`).
- G6. Discoverability: SEO/GEO/AEO-optimized repository presence (Section 11).

### Non-Goals
- NG1. **No internal-endpoint emulation.** The undocumented `POST /alpha/generate` CLI harness route is out of scope permanently for v1 (see Decision D1). If ever revisited, it is an explicit, isolated adapter behind a flag — never the default path.
- NG2. **No telemetry spoofing ("L3").** We do not fabricate CLI telemetry events toward vendor ingestion endpoints. Rationale: architecturally pointless against the official API surface (telemetry is bound to OAuth CLI sessions, not API keys), fragile against obfuscated bundles whose ingest tokens change per build, and reputationally toxic for an OSS project. Documented as an explicit decision, not an omission.
- NG3. No multi-tenant "carpool"/credential-sharing marketplace. Accounts belong to the operator.
- NG4. No web dashboard in v1 (JSON endpoints first; HTML page is a fast-follow candidate).
- NG5. No other providers in v1 (Command Code only; the architecture keeps adapters swappable).
- NG6. No enforcement of provider quota windows client-side — the vendor enforces them server-side; we only build *awareness* for routing (FR-7).

## 4. Target Users

| Persona | Situation | Value |
|---|---|---|
| **Polyglot CLI user** | Runs opencode/pi.dev daily, pays for a Command Code GOAT/Pro/Max plan | Use paid models from any tool without juggling providers |
| **Multi-account operator** | Owns several Command Code accounts/keys (e.g., personal + team seats they administer) | One endpoint, smart spread, per-account visibility |
| **Agent tinkerer** | Scripts, CI bots, editor plugins speaking OpenAI/Anthropic wire | Stable local endpoint with retries so flaky upstreams stop breaking runs |

Explicitly out of audience: people looking to evade bans on accounts they don't own, or resell shared subscription access.

## 5. Competitive Landscape (summary)

| Project | ★ (2026-08) | What it proves | Where we win |
|---|---|---|---|
| router-for-me/CLIProxyAPI | 48.6k | Subscription→API at scale, round-robin | CC-specific depth, auto-catalog UX, credibility engine |
| Wei-Shaw/sub2api | 39.2k | Account pools, carpool concept | No carpool scope creep; EN-first docs; safety framing |
| musistudio/claude-code-router | 36.9k | Control-plane positioning, retries/pools | Zero-config catalog; CC-native headers/ZDR handling |
| tbphp/gpt-load | 6.3k | Key pools, hot reload, admin UI | Single-binary simplicity via npx; auto-catalog |
| ericc-ch/copilot-api | 4.1k | Placeholder-auth UX, dual protocol, pacing flags | Same UX aimed at CC + learned-ceiling pool |
| motiful/cc-gateway | 3.0k | Identity-normalization demand (born from a ban story) | We prevent looking anomalous instead of rewriting identity |
| opencode-commandcode-provider | 45 | Direct upstream knowledge, community pain list | Standalone server (no plugin wiring bugs), retries, live catalog |

Key precedent: `luohy15/y-router` archived itself once OpenRouter shipped native support — providers absorb thin translation layers. Our moat must be operational (pool + credibility + DX), not translation.

## 6. Decision Log (from grilling sessions, 2026-08-24)

| # | Decision | Chosen | Rejected & why |
|---|---|---|---|
| D1 | Upstream | **Official Provider API** (`/provider/v1/*`) | Internal `/alpha/generate`: undocumented, version-pinned header already broke the reference plugin once, ToS-hostile |
| D2 | Credibility scope | **L2 conductal + L1 hygiene** (pacing, anti-burst, cooldowns, budget-aware routing; coherent UA/version) | Passive-only (too weak for operator goal); Active-total incl. L3 telemetry spoofing (fragile, contradictory signals, reputationally fatal) |
| D3 | Multi-account meaning | **N own API keys** across operator's accounts | Carpool sharing (multi-tenant complexity); OAuth import from `~/.commandcode/auth.json` (non-contractual, fast-follow candidate) |
| D4 | Stack | **TypeScript / Bun** | Python port of fx-gateway-proxy (npx friction beats code reuse; port algorithms with tests); Go (slower iteration for CLI-agent ecosystem fit) |
| D5 | Delivery phasing | **v0.1 → v0.2 → v1** (Section 8) | Everything-in-v1 (never ships) |
| D6 | Name | **`commandgate`** (verified free on GitHub 2026-08-24) | `gatecode` (generic, weaker CC SEO); anything `cc-*`, `agent*`, `model*`, `*proxy` (crowded/taken) |
| D7 | Product nature | **Public OSS day one, MIT, responsible-use disclaimer** | Private-first (kills SEO momentum; nothing proprietary to protect) |
| D8 | Downstream auth | **Placeholder-key trick default + optional virtual keys** | Mandatory keys always (friction); auth-free even when exposed (unsafe) |
| D9 | Config | **`commandgate.json` + env overrides (env wins), hot reload** | Pure env (poor ergonomics for labeled account metadata) |
| D10 | Repo home | **github.com/danielxxomg/commandgate**; GitHub ops via `gh` CLI or GitHub MCP | — |

## 7. Upstream Contract (verified facts)

All facts below verified empirically on 2026-08-24 against the live service and official docs:

```
Base:      https://api.commandcode.ai/provider/v1
OpenAI:    POST /chat/completions          (streaming supported)
Anthropic: POST /messages                  (streaming supported)
Catalog:   GET  /models                    → PUBLIC, no auth required
Auth:      Authorization: Bearer <CMD_API_KEY>   (x-api-key accepted on /messages)
ZDR:       x-cmd-zdr header semantics (422 cmd_zdr_no_providers when unset where required)
Plan gate: Go ($1) → 403 upgrade_required (no API access)
           GOAT / Pro / Max / Team / Provider ($15 PAYG) → allowed
Limits:    rolling 5-hour + weekly windows denominated in credit-value,
           enforced SERVER-SIDE per account (we route around, never enforce — see FR-7)
Models:    {id, object:"model", created, owned_by:"command-code", name, context_length}
           ⚠ IDs are CASE-SENSITIVE ("Qwen/Qwen3.7-Flash" ok; lowercase → 403 model_not_recognized)
Missing metadata in /models: pricing (in/out/cache_read/cache_write), reasoning flag,
           tool_call flag, plan tier → sourced from enrichment table (FR-3)
```

Error-classification seeds (from reference-plugin PR #10 lists and observed markers): retryable = 429/500/502/503/504 + network exceptions; fatal = 401/403 (`upgrade_required`, `model_not_recognized`), 422 validation; quota-exhaustion signals = credit-marker strings / window-limit bodies → mark account cooling, route elsewhere.

## 8. Requirements by Phase

### v0.1 — Core Proxy ("useful in days")

| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-1a | Inbound `POST /v1/chat/completions` (OpenAI wire), streaming SSE + non-streaming | opencode configured with `baseUrl=http://localhost:<port>/v1` streams a completion end-to-end; tool calls round-trip |
| FR-1b | Inbound `POST /v1/messages` (Anthropic wire), streaming SSE + non-streaming | pi.dev / Anthropic-wire client streams end-to-end; `count_tokens` served (approximation documented until real counter available) |
| FR-2 | Outbound adapter to official Provider API, both wires, single upstream key | Upstream errors surfaced as proper protocol errors (never swallowed); SSE ping/keepalive relayed |
| FR-3 | Live model catalog: fetch public `/provider/v1/models` at startup + periodic refresh; serve dynamic `GET /v1/models`; case-preserving ID handling | Fresh install shows ≥ the 58 live models with zero user config; new upstream models appear after refresh without restart |
| FR-4 | Retry engine: classified statuses + network errors, backoff `0.8×2ⁿ+jitter` capped 20 s, max attempts configurable | Injected 503 mid-stream before first byte → transparent retry; after first byte → clean stream termination with error event (no duplicate content) |
| FR-5 | Config file `commandgate.json` + env overrides (env wins); hot reload via watcher | Adding/removing a key takes effect ≤ 2 s without restart; malformed config rejected with actionable message |
| FR-6 | Security baseline: bind localhost by default; all logs/stats mask keys (`sk-…abcd` style) | External-interface binding requires explicit opt-in; grep of logs yields no full secrets |
| FR-7 | Distribution: `npx commandgate`, `bunx commandgate`, Dockerfile → GHCR multi-arch image, docker-compose sample | Cold start to listening server < 5 s locally |

### v0.2 — Account Pool & Observability

| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-8 | Account Pool: N labeled Command Code keys (`accounts[]` with name/key/enabled/weight); weighted selection with anti-thundering jitter; placeholder downstream auth (`dummy`/`placeholder` fall through to pool) + optional `GATEWAY_API_KEYS` virtual keys when bound beyond localhost | Two accounts alternate under load per weights; placeholder auth works on localhost by default; external binding rejects unauthenticated calls unless virtual keys defined |
| FR-9 | Per-account health tracking (port of fx KeyPool, test-covered): sliding-window load, learned ceilings (est ×0.8 on 429, ×1.1 on sustained success up to caps), exponential cooldown 30 s→300 s reset on success, weight penalty on 401/5xx without cooldown | Simulated 429 storm routes traffic away within one request and recovers automatically; state survives restart (persisted snapshot) |
| FR-10 | Budget-aware routing: consume upstream error signals (window/quota bodies, credit-exhaustion classes) to proactively deprioritize near-exhausted accounts before hard failures | An account emitting window-limit signals receives no further picks until signal clears or TTL expires |
| FR-11 | `GET /health` (liveness) and `GET /v1/stats` (per-account: masked key, requests, tokens, load, est. ceiling, cooldown state, latency p50/p95) | Stats renderable with `curl \| jq` one-liner from README |

### v1.0 — Credibility Engine (L2 + L1 hygiene)

| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-12 | Adaptive pacing: configurable per-account concurrency caps and inter-request smoothing; global anti-burst guard | Load test with 50 parallel synthetic clients shows bounded concurrency per account, queueing others instead of hammering |
| FR-13 | Session coherence (L1-lite): coherent `User-Agent` identifying the gateway honestly (`commandgate/<version>`), optional `x-command-code-version` sync job (registry check, cached 24 h) for operators who enable CLI-coherent mode; per-client virtual session IDs stable across a conversation | Header set deterministic and documented; sync job fails soft (keeps last known) |
| FR-14 | Reasoning normalization (closes upstream issue #18 gap as first-mover): map OpenAI `reasoning_effort`, Anthropic `thinking.budget_tokens` tiers onto Command Code parameters; passthrough where supported, documented downgrade otherwise | Same conversation yields equivalent reasoning behavior on both inbound wires |
| FR-15 | Credibility report surfaced in `/v1/stats`: per-account "posture" summary (cooldowns, throttles observed, pacing interventions) — making polite behavior visible, not magic | Operator can explain any account's current state in one screen |

### Fast-follow backlog (not committed)
OAuth-token import from local CLI auth (D3 fast-follow), minimal HTML dashboard, additional providers via adapter interface, Claude Code gateway-protocol bridge (`/v1/messages` verbatim-forward mode per code.claude.com llm-gateway-protocol), WebUI-based onboarding.

## 9. Architecture Overview

```
opencode ─┐                                  ┌─ account A (key)
pi.dev ───┤  OpenAI / Anthropic wire         │  health: load·ceiling·cooldown·budget
codex-ish ├──────────────────────────────►   │
editors ──┘  placeholder or virtual key       ├─ account B …
                                              │
        ┌─────────────────────────────┐       └─ account N
        │ commandgate (Bun/TS)        │            ▲
        │  HTTP server (Hono or bare) │────────────┘  official
        │  ├─ protocol adapters (2)   │                POST /provider/v1/{chat/completions,messages}
        │  ├─ model registry          │◄── GET /provider/v1/models (public) + enrichment table
        │  ├─ account pool + health   │     (CI job refreshes enrichment; opens PR on drift)
        │  ├─ credibility engine      │
        │  ├─ retry classifier        │
        │  └─ state store (JSON snap) │
        └─────────────────────────────┘
```

Component rules:
- **One writer language**: TypeScript, Bun runtime; zero runtime deps goal where feasible (reference plugin proved the AI-SDK-free path works).
- **Adapters are pure functions** wire↔wire with golden-file tests (SSE transcripts captured from real upstream shapes).
- **Pool logic is a pure module** fed by clock/error injections — the fx algorithm ported 1:1 with unit tests reproducing its published behaviors.
- State = JSON snapshot file next to config (restart-safe health), atomic write.
- Errors: typed taxonomy (`RetryableUpstream`, `FatalUpstream`, `QuotaExhausted`, `ConfigInvalid`) mapped per inbound wire.

## 10. Compliance & Responsible-Use Stance

- Official API only (D1). Each operator supplies keys for accounts they control (D3).
- Honest identification: default UA names the gateway (FR-13); no identity forgery, no telemetry fabrication (NG2).
- We respect server-side windows; the product optimizes *cleanliness*, not evasion (NG6, FR-10/12).
- README carries a prominent responsible-use note (mirroring the tone that let copilot-api/cc-gateway thrive) + MIT license.
- This stance is a feature: it is the defensible position nobody in the niche owns head-on (market-scan keyword #10: frame as safety, never evasion).

## 11. Repository Package (SEO / GEO / AEO)

### Name
`commandgate` — verified free (GitHub search 2026-08-24; only dead 0★ unrelated repos nearby). Exact-match for "command" + "gate", pronounceable, short enough for `npx`.

### GitHub description (≤ ~160 chars)
> Turn your Command Code plan into OpenAI- & Anthropic-compatible APIs. Self-hosted gateway with multi-account pooling, smart key rotation, and polite pacing.

Alt variant (AEO answer-first):
> A self-hosted gateway exposing Command Code models to any coding CLI (OpenCode, pi.dev) via OpenAI/Anthropic-compatible endpoints. Multi-account pool, retries, ban-safe pacing.

### Topics (all 20 slots)
`ai-gateway` `llm-gateway` `llm-proxy` `api-gateway` `command-code` `commandcode` `openai-compatible` `anthropic-compatible` `coding-agent` `opencode` `cli-tools` `developer-tools` `self-hosted` `key-rotation` `multi-account` `rate-limiting` `reverse-proxy` `bun` `typescript` `llm`

### Keyword matrix (target vs saturation)

| Phrase (intent) | Saturation (scan 2026-08-24) | Action |
|---|---|---|
| `command code api proxy` / `commandcode gateway` | 🟢 effectively empty | Primary H1/H2 phrases |
| `claude proxy for opencode`-class ("use X models in Y cli") | 🟢 underserved pattern | README snippet headings: "Use Command Code models in OpenCode / pi.dev" |
| `coding agent gateway self-hosted` | 🟢 underserved | Description + topics |
| `llm api key rotation proxy` | 🟡 moderate (gpt-load) | Feature section wording |
| `multi-account llm pool` (EN) | 🟢 underserved (CN-first incumbents) | Feature section + comparison table |
| `turn ai subscription into api endpoint` | 🟢 reopened (BYOKEY archived) | FAQ entry |
| `claude code router alternative` | 🟢 underserved (comparison intent) | Comparison table (§5 adapted) wins AEO citations |
| generic `self-hosted llm gateway docker` | 🔴 owned by litellm/new-api | Qualify always with "for coding agents" |

### GEO/AEO mechanics
Answer-first repo description; FAQ section mirroring `FAQPage` schema on the future docs page; comparison tables with concrete numbers (models count, cold-start time); semantic heading hierarchy; no keyword stuffing (measured to hurt AI-citation visibility).

## 12. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Vendor changes Provider API shape | Med | High | Adapter isolation; contract tests against recorded fixtures; graceful degradation to last-good catalog |
| Catalog metadata drift (pricing/tiers) | High | Low | Enrichment table owned by scheduled CI job opening drift PRs (the exact mechanism PR #19 wished existed) |
| Case-sensitive model IDs bite users | High | Med | Registry normalizes lookup case-insensitively, forwards exact canonical ID upstream; warning on near-miss |
| Perceived as ban-evasion tool | Med | High | §10 stance, honest UA, L3 exclusion documented, disclaimer prominent |
| Bun runtime edge cases (SSE/proxy APIs) | Med | Med | Node-compat fallback target kept (same TS runs on Node 22); CI matrix bun + node |
| Incumbents add auto-catalog | Med | Med | Speed + CC-specific depth (ZDR, tier gating, reasoning mapping) |
| Plan-tier confusion (Go 403) | High | Low | Startup preflight: validate keys, detect `upgrade_required`, print plain-language diagnosis |

## 13. Success Metrics

- Time-to-first-token < 60 s from `npx commandgate` on a fresh machine (README promise, e2e-tested).
- Zero manual model-list edits required across a 90-day window including at least one upstream catalog change (auto-refresh proven).
- Community traction: issue-to-PR response loop healthier than reference repo (no stale-catalog pileups by construction).
- `/v1/stats` adopted: operators can attribute every failure to an account decision (support burden proxy).

## 14. Appendix A — README.md draft

```markdown
# commandgate

> Turn your Command Code plan into OpenAI- & Anthropic-compatible APIs — self-hosted,
> multi-account, politely paced.

[badges: CI · license MIT · bun · docker pulls · latest release]

**commandgate** is a tiny gateway that exposes the models included in your
[Command Code](https://commandcode.ai) subscription through standard API endpoints,
so tools like **OpenCode**, **pi.dev**, or any OpenAI/Anthropic-wire client can use them
without touching their internals.

- 🔌 **Connect in one line** — set a base URL, send any dummy key on localhost
- 📇 **Auto model catalog** — fetched live from Command Code's public endpoint; you never edit model lists
- 🔁 **Retries that work** — classified backoff, mid-stream safe, errors never swallowed
- 👥 **Account pool** — rotate N of *your own* keys with per-account health and stats
- 🧠 **Credibility Engine** — adaptive pacing, anti-burst, budget-aware routing that keeps accounts clean
- 📊 **Observability** — `/health` + `/v1/stats`, secrets always masked

## Quick start
\`\`\`bash
npx commandgate --api-key cmd_sk_...
# Gateway on http://localhost:8080 — 58+ models ready
\`\`\`

Point OpenCode at it:
\`\`\`json
{ "provider": { "commandgate": {
    "npm": "@ai-sdk/openai-compatible",
    "options": { "baseURL": "http://localhost:8080/v1" },
    "models": {} } } }
\`\`\`
(models appear automatically — no list to maintain)

Point pi.dev at it: same idea — Anthropic-compatible base URL `http://localhost:8080`,
any placeholder key on localhost.

## Multiple accounts
\`\`\`json
{
  "accounts": [
    { "name": "personal", "key": "cmd_sk_..." },
    { "name": "team-seat", "key": "env:CC_TEAM_KEY", "weight": 2 }
  ]
}
\`\`\`

## How the Credibility Engine protects your accounts
Per-account concurrency caps, smoothed pacing, exponential cooldowns on throttling,
and routing around accounts whose weekly/5-hour budgets signal exhaustion.
It makes your traffic look like what it is — a well-behaved client — not like a farm.
We never fake CLI identity or telemetry; see PRD §10 for the full responsible-use stance.

## Comparison
[table: commandgate vs claude-code-router vs CLIProxyAPI vs gpt-load — auto-catalog ✓/✗,
CC-native ✓, pool learning ✓, npx one-liner ✓ …]

## FAQ
**Do I need an API key to connect my CLI?** Not on localhost — send any placeholder…
**Which plans work?** GOAT/Pro/Max/Team/Provider. The $1 Go plan has no API access…
**Is this affiliated with Command Code?** No. Independent, MIT, uses their official Provider API…
**Is this for sharing accounts?** No — your own accounts, responsibly paced…

## Responsible use
commandgate wraps Command Code's official Provider API using credentials you own.
Abusing a provider's terms can get *your* accounts suspended regardless of tooling.
MIT licensed, not affiliated with commandcode.ai.
```

## 15. Appendix B — Research Evidence Index

- **Local install map**: `command-code` v1.32.1 (mise/npm), config dir `~/.commandcode/` (auth.json 700), bundle-derived header enum, telemetry hosts, BYOK baked bases. Claude Code secondary facts (`ANTHROPIC_BASE_URL` gateway pattern) archived for the fast-follow bridge.
- **Reference repos cloned**: `/tmp/opencode/fx-gateway-proxy` (Python/FastAPI; KeyPool algorithm at `pool.py`, retry loop `server.py:_acquire_upstream`, placeholder keys `config.py:13`), `/tmp/opencode/opencode-commandcode-provider` (TS/Bun plugin; envelope builder `src/convert.ts:170-215`, pinned header history commit `9a57969`).
- **Pain-point inventory**: issues #2, #7, #8, #12, #18; PRs #1, #5, #6, #9, #10, #11, #13, #15/#16/#17, #19 of opencode-commandcode-provider (14 total, none merged since 2026-05-25).
- **Market scan date**: 2026-08-24; star counts point-in-time; y-router archival precedent noted as strategic constraint.
