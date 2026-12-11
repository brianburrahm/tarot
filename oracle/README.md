# Madame Sosostris reader

Static GitHub Pages frontend with the existing shuffled 78-card image catalog, Celtic Cross layout, sound and card reveals. The Worker streams plain-text SSE. The browser holds the opening spread and conversation only in memory, and sends the original context on every follow-up. No spice control, study panel, archive uploads, card meanings or prompt text in analytics. The former deck.json and google-archive files remain as historical source files; the reader does not load them.

## Deployment

1. Set a low provider spending limit and confirm the requested model ID is available for your Anthropic API account. The requested default is `claude-sonnet-5-5`; change LLM_MODEL if the provider rejects it.
2. From oracle/, run `npx wrangler@latest login`, then `npx wrangler@latest secret put LLM_API_KEY` and enter the key at the terminal prompt (never commit it). Run `npx wrangler@latest deploy`.
3. Set only the public Worker base URL in root oracle.js (ORACLE_ENDPOINT) before merging to main. CORS allows https://brianburrahm.github.io. Do not put provider keys in the frontend.
4. The Worker requires its IP rate-limiter binding. CORS and IP limits alone do not prevent direct API abuse; restrict access or implement a hard budget before sharing publicly. This branch intentionally leaves the endpoint unconfigured rather than guessing a URL or replacing the live trainer with a nonfunctional reader.

Provider adapters export an async iterable stream(system,messages,env,signal). Add a provider module and register it in providers/index.js, then configure LLM_PROVIDER and LLM_MODEL. No accounts, persistent readings, analytics transcripts or external profile fetches.

The chat endpoint receives the same validated reading context as /api/read plus alternating assistant/user history. The client freezes the opening spread when the reading starts. Failed streams are discarded and may be retried without changing cards. Refresh or New reading discards context.
