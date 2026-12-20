# J.A.R.V.I.S.

A cloud-hosted personal AI assistant designed for desktop and mobile, with an Iron Man-inspired command-centre interface.

## Current status — 0.2.0

- Responsive PC and iPhone interface
- Chat UI and browser speech input
- Cloudflare Pages static hosting
- Cloudflare Pages Functions for API routes
- Cloudflare Workers AI binding for inference
- GitHub Actions syntax checks
- GitHub repository coding agent and persistent memory are still planned; they are not yet operational

## Architecture

- **Website:** Cloudflare Pages, serving the `public/` directory
- **Backend:** Cloudflare Pages Functions in `functions/api/`
- **AI:** Cloudflare Workers AI binding named `AI`
- **Model:** defaults to `@cf/zai-org/glm-4.7-flash`; override with the `JARVIS_MODEL` environment variable if needed
- **Source and CI:** GitHub and GitHub Actions
- **Future memory:** Cloudflare D1, to be added after the initial deployment is verified
- **Future coding agent:** authenticated GitHub integration + planner + branch-based edits + isolated build/test runner

## Deploy to Cloudflare Pages

1. In Cloudflare, open **Workers & Pages** and create a Pages project.
2. Connect the GitHub repository `PopcornParty/jarvis`.
3. Set the production branch to `main`.
4. Set **Framework preset** to `None`.
5. Leave the build command empty.
6. Set the build output directory to `public`.
7. Deploy.

The Pages Functions are discovered from the root-level `functions/` directory.

## Enable Workers AI

In the Pages project settings, open **Bindings** and add a Workers AI binding:

- Variable name: `AI`
- Binding type: **Workers AI**

Save and redeploy. The `/api/health` endpoint reports whether the binding is present. If the chosen model is unavailable on the account, set `JARVIS_MODEL` to a model enabled for that account.

## Verify

- Open `https://YOUR-PAGES-DOMAIN.pages.dev/` for the website.
- Open `https://YOUR-PAGES-DOMAIN.pages.dev/api/health` for the backend status.
- Send a short message in the chat to verify inference.

## Cost and limits

The application can run within Cloudflare's free allowances, but Workers AI, Pages Functions and GitHub Actions have quotas and usage limits. No unlimited usage is promised. Check the current Cloudflare dashboard for account-specific limits.

## Security principles

- Keep credentials in Cloudflare bindings/secrets, never in browser code or Git.
- Do not execute model-generated shell commands inside a request handler.
- The future coding agent must use scoped GitHub permissions, isolated runners, branch-based changes, tests and explicit controls for destructive actions.
- Add authentication before storing private conversations or enabling account-level GitHub actions.

## Roadmap

1. Verify Pages deployment and Workers AI chat
2. Add D1-backed memory and user authentication
3. Add secure GitHub App/OAuth integration
4. Build the repository coding agent and isolated Actions runner
5. Add voice output and richer speech interaction
