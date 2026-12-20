# J.A.R.V.I.S.

A cloud-hosted personal AI assistant designed for desktop and mobile, with an Iron Man-inspired command-centre interface.

## Current status — 0.1.0

- Responsive PC and iPhone interface
- Chat UI and browser speech input
- Vercel serverless health endpoint
- Secure OpenAI-compatible chat adapter
- GitHub Actions syntax checks
- AI provider intentionally not configured by default
- Coding agent and persistent memory are planned, not yet operational

## Architecture

- **Frontend:** static HTML, CSS and browser JavaScript
- **Backend:** Vercel serverless functions (Node.js)
- **AI adapter:** configurable OpenAI-compatible HTTPS endpoint
- **CI:** GitHub Actions
- **Future coding agent:** model-driven planner + GitHub repository tools + isolated build/test runner + audited change reports
- **Future memory:** persistent database with per-user authentication and access controls

## Deploy to Vercel

1. Import this repository into Vercel.
2. Keep the project root at the repository root.
3. Deploy with the default static output and serverless API functions.
4. The dashboard and health endpoint work without an AI provider.

## Activate chat

In Vercel → Project → Settings → Environment Variables, configure:

- `AI_BASE_URL`: HTTPS base URL for an OpenAI-compatible API (for example, a provider's documented v1 endpoint)
- `AI_MODEL`: exact model identifier supported by that provider
- `AI_API_KEY`: provider credential

Redeploy after adding variables. Never put secrets in frontend code, commit them, or paste them into chat.

**Cost note:** the application code is free to host within platform allowances. Model inference is a separate service and may have quotas, rate limits or costs. This project does not claim unlimited hosted AI.

## Local syntax checks

Requires Node.js 20 or newer:

```bash
npm run check
```

## Security principles

- Never expose provider credentials to the browser.
- Never execute model-generated shell commands in the Vercel request process.
- The future coding agent must use scoped GitHub permissions, isolated runners, branch-based changes, tests and explicit controls for destructive actions.
- Add authentication before storing private conversations or allowing account-level GitHub actions.

## Roadmap

1. Provider selection and real model verification
2. Authentication and persistent memory
3. GitHub OAuth / App integration with least privilege
4. Coding agent planning, repository editing and isolated Actions runner
5. Voice output and improved speech interaction
