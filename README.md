# commandgate

> Turn your Command Code plan into OpenAI- & Anthropic-compatible APIs — self-hosted, multi-account, politely paced.

![License](https://img.shields.io/badge/license-MIT-blue) ![Bun](https://img.shields.io/badge/runtime-Bun-f472b6)

**commandgate** is a tiny self-hosted gateway that exposes the models included in your [Command Code](https://commandcode.ai) subscription through standard API endpoints, so tools like **OpenCode**, **pi.dev**, or any OpenAI/Anthropic-wire client can use them without touching their internals.

- 🔌 **Connect in one line** — set a base URL, send any dummy key on localhost
- 📇 **Auto model catalog** — fetched live from Command Code's public endpoint; you never edit model lists
- 🔁 **Retries that work** — classified backoff, mid-stream safe, errors never swallowed
- 👥 **Account pool** — rotate N of *your own* keys with per-account health and stats
- 🧠 **Credibility Engine** — adaptive pacing, anti-burst, budget-aware routing that keeps accounts clean
- 📊 **Observability** — `/health` + `/v1/stats`, secrets always masked

Built with TypeScript on Bun. Uses **only Command Code's official Provider API** (`/provider/v1/*`). Not affiliated with commandcode.ai.

## Status

🚧 Under active development — v0.1 core proxy in progress (see [PRD.md](./PRD.md) §8 for the roadmap).

## Responsible use

commandgate wraps Command Code's official Provider API using credentials you own. Abusing a provider's terms can get *your* accounts suspended regardless of tooling. This project deliberately excludes telemetry spoofing and credential sharing: it optimizes clean, well-behaved client conduct — never evasion.

## License

[MIT](./LICENSE)
