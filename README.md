# J.A.R.V.I.S.

JARVIS is a personal intelligence system, not a rebranded model-provider chatbot. Its model is an interchangeable inference component; identity, operating rules, skill registry, orchestration, memory and execution tools belong to this project.

## Current release — 0.3.0

- Responsive PC/iPhone interface
- Cloudflare Pages hosting and Pages Functions
- Cloudflare Workers AI inference
- Versioned JARVIS identity and operating principles
- Central skill registry that reports only implemented capabilities
- Honest capability reporting in `/api/health`
- GitHub Actions syntax checks

## Architecture

- **Identity and policy:** `functions/lib/identity.js`
- **Skill registry:** `functions/lib/skills.js`
- **Orchestration/API:** `functions/api/chat.js`
- **Health and capability reporting:** `functions/api/health.js`
- **Inference:** Cloudflare Workers AI binding named `AI`; default model `@cf/zai-org/glm-4.7-flash`
- **Website:** Cloudflare Pages serving `public/`
- **Source and checks:** GitHub

The underlying model is not JARVIS itself. It supplies language generation; this repository defines JARVIS's identity, operating principles and connected abilities. Changing the model later should not require rewriting the assistant system.

## Deployment

Cloudflare Pages is connected to `PopcornParty/jarvis`, production branch `main`, framework preset `None`, empty build command, and output directory `public`. The root-level `functions/` directory supplies Pages Functions.

Add a Workers AI binding named `AI` in the Pages project settings. Keep credentials in Cloudflare secrets/bindings, never in Git.

## Capability status

The skill registry is the source of truth. A capability must not be described as operational until its implementation and verification exist.

- Conversation and task planning: available through the configured model.
- Web research: planned; requires a reliable search/fetch implementation.
- GitHub coding: planned; requires JARVIS-specific GitHub authorisation and a safe branch-based execution workflow.
- Persistent memory: planned; requires authenticated, user-controlled storage.

## Upgrade philosophy

JARVIS is designed to grow through versioned modules, skills, tests and migrations. New skills should be independently testable, explicitly registered, and reported as available only after they work. Model-generated content is untrusted input; never execute generated shell commands in a request handler. Coding changes should use scoped GitHub permissions, branches, tests and explicit approval for destructive actions.

Cloudflare and GitHub free tiers have quotas. This project does not promise unlimited inference or execution.
