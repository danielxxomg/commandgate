/**
 * commandgate — entrypoint (scaffold).
 *
 * Self-hosted gateway exposing Command Code models via the official
 * provider/v1 API with OpenAI- and Anthropic-compatible wires.
 * See PRD.md for the approved product baseline (decisions D1-D10 are closed).
 *
 * The v0.1 server (FR-1..FR-7) lands through SDD work units.
 */

const VERSION = "0.1.0";

export function version(): string {
  return VERSION;
}

if (import.meta.main) {
  console.log(`commandgate v${VERSION} — scaffold. The gateway server arrives with v0.1 work units.`);
}
