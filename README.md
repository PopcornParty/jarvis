# J.A.R.V.I.S.

JARVIS is a personal intelligence system. Its language model is an interchangeable inference component; identity, skills, memory, research and execution tools belong to this project.

## Stack
- Cloudflare Pages + Pages Functions
- Cloudflare Workers AI (AI binding), default model @cf/zai-org/glm-4.7-flash
- Cloudflare D1 for account sessions and user-approved memory
- GitHub OAuth for repository access
- GitHub branches + draft pull requests for code changes
- DuckDuckGo HTML search endpoint for public web results
- GitHub Actions for syntax checks on pushes and pull requests

## Cloudflare setup required
The code deploys from main, but private features remain unavailable until these bindings and secrets are configured on the Pages project.

1. Create a D1 database named jarvis-db.
2. In the D1 Console, run migrations/0001_initial.sql.
3. In Pages > jarvis > Settings > Functions > D1 database bindings, add binding name DB and select jarvis-db. Apply it to Production (and Preview if wanted).
4. Create a GitHub OAuth App. Set its Authorization callback URL to https://jarvis-2ct.pages.dev/api/auth/callback. Homepage URL: https://jarvis-2ct.pages.dev/.
5. In Pages > Settings > Environment variables, add these as encrypted Production secrets: GITHUB_CLIENT_ID (OAuth App client ID), GITHUB_CLIENT_SECRET (OAuth App client secret), and JARVIS_SESSION_SECRET (a new random secret at least 32 characters long).
6. Redeploy the Pages project after adding bindings and secrets.

GitHub OAuth requests repo and workflow scopes so JARVIS can inspect authorised repositories, create branches and pull requests, and allow pull-request Actions checks. The OAuth access token is stored server-side in D1; it is never placed in browser local storage. Disconnecting removes the server-side session.

## Features and safety
- Chat and browser speech input/output.
- Web research searches public DuckDuckGo results. Search results are leads; open and verify original sources. This is not a full browser or crawler.
- Coding workspace lists authorised repositories, reads a file, and submits a complete replacement as a new branch and draft pull request. It does not execute arbitrary shell commands or merge automatically.
- GitHub Actions checks run on pull requests according to the repository workflow.
- Long-term memory is saved only when the user explicitly adds it. Memories are scoped to the connected GitHub login, injected into chat as context, and can be individually or collectively deleted.
- Features requiring D1 or OAuth are reported unavailable until their bindings and secrets exist.

## Deploy
Cloudflare Pages uses production branch main, framework preset None, no build command, and output directory public. The root functions directory provides Pages Functions. Keep credentials in Cloudflare secrets, never Git.

Free tiers have quotas. This project does not promise unlimited inference, search or execution.