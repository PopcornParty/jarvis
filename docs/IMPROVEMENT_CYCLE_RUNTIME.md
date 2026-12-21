# JARVIS improvement cycle — operational status

The owner-authenticated /api/improvement-cycle endpoint runs a fixed eight-case benchmark against the deployed independent core, aggregates the owner's last 30 days of helpful/needs-work feedback, compares the benchmark with the prior recorded cycle, records versioned evidence in D1, and executes bounded deterministic specialist checks against the supplied evidence, recording each result and its evidence.

It is deliberately conservative:
- Benchmark cases are fixed and versioned with the protocol.
- Feedback is a signal, not an instruction and not proof of correctness.
- Insufficient sample size or any regression blocks promotion.
- The endpoint cannot generate or deploy code.
- Specialist roles run deterministic checks, not live reasoning agents. A check is marked blocked when required evidence is missing or a benchmark fails; unavailable source research, performance timings, accessibility audits, API-contract checks, schema verification, documentation verification and CI evidence are not fabricated.

This endpoint runs when called by the authenticated owner. It is not yet an unattended scheduled D1 job. Do not describe it as autonomous until a secured scheduler invokes it and successful scheduled runs are observed.


### Live runtime evidence

Each manual and scheduled cycle now performs read-only D1 inspection: it confirms database queries work, checks the presence of `agent_feedback`, `agent_specialists`, `jarvis_improvement_runs` and `jarvis_skill_learning`, and verifies the `agent_feedback.skill` column. The result is persisted with the cycle metrics and shown in the dashboard log. Missing tables or columns are reported as not ready; no schema or application code is automatically rewritten by this inspection. This is database/runtime evidence, not a full production HTTP, accessibility, performance or security penetration test.
