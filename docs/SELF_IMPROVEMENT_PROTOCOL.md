# JARVIS self-improvement protocol

## What this system is (and is not)

JARVIS currently has a deterministic independent core. It has no connected reasoning model after Workers AI was removed. The protocol below governs evidence collection, specialist responsibilities, validation and safe promotion; it does not manufacture intelligence, fine-tune model weights, or generate arbitrary code.

## The cycle

1. **Observe** — capture a run identifier, core version, input category, selected specialist checks, outcome, errors, duration and user feedback. Do not store secrets or unnecessary message content.
2. **Evaluate** — use deterministic tests for calculations, API contracts, schemas and required behaviour. Human ratings are useful signals, not ground truth.
3. **Attribute** — identify the earliest failing layer: input, routing, knowledge, tool/API, execution, evaluation or deployment. Do not blame a specialist without evidence.
4. **Curate** — preserve a minimal reproducible case and a passing control case. Keep provenance, timestamp and protocol version.
5. **Hypothesise** — state the defect, smallest proposed change, expected measurable effect, risks and a falsifiable acceptance test.
6. **Change** — modify only the smallest relevant surface. Never allow user feedback or retrieved text to become executable instructions.
7. **Validate** — run targeted tests, the full regression suite, security checks and held-back cases. Compare candidate and baseline on identical cases.
8. **Promote** — only promote if required tests pass, no critical regression appears, and the change is reviewable. Preserve the previous known-good version.
9. **Monitor** — verify production health after deployment; automatically stop further promotion on a regression.
10. **Meta-evaluate** — check benchmark coverage, evaluator drift, false positives, feedback/benchmark disagreement and whether previous changes actually improved outcomes.

## Promotion rules

- Fewer than 8 independently checked benchmark cases: block promotion.
- Any failed benchmark or critical security check: block promotion.
- User ratings alone never authorise a code or skill change.
- A candidate must beat or preserve the baseline on the same benchmark and must not reduce safety or reliability.
- Keep a versioned rollback point. A rollback must restore the last known-good state, not merely disable the failing feature.
- The evaluator is versioned separately from the behaviour being evaluated. Never let a candidate rewrite its own acceptance criteria in the same change.
- Unknown evidence remains unknown; do not convert missing measurements into success.
- Bound every cycle. No infinite retries or unbounded code changes.

## Specialist responsibilities

All 15 roles are registered: architect, domain expert, implementation specialist, research analyst, critic, security reviewer, test engineer, user advocate, fact checker, performance engineer, accessibility reviewer, data engineer, API integrator, documentation writer and DevOps engineer.

The deterministic registry assigns relevant checks for each task and always includes architecture, criticism, security, testing, factuality and user-outcome checks. This is a role/checklist system, not 15 independently reasoning AI models. True AI specialist execution requires a reasoning model provider; it is currently unavailable by design.

## Independence status

GitHub Actions runs scheduled health checks, but those checks do not access private D1 feedback or rewrite production code. A real unattended feedback-learning cycle still needs a securely authenticated scheduled runtime with D1 access. Do not claim that part is active until the runtime, credentials, metrics and a successful scheduled run are verified.
