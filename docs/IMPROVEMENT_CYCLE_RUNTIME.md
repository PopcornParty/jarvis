# JARVIS improvement cycle — operational status

The owner-authenticated /api/improvement-cycle endpoint runs a fixed eight-case benchmark against the deployed independent core, aggregates the owner's last 30 days of helpful/needs-work feedback, compares the benchmark with the prior recorded cycle, records versioned evidence in D1, and reports specialist check assignments.

It is deliberately conservative:
- Benchmark cases are fixed and versioned with the protocol.
- Feedback is a signal, not an instruction and not proof of correctness.
- Insufficient sample size or any regression blocks promotion.
- The endpoint cannot generate or deploy code.
- Specialist roles are checklists in this no-model configuration, not live reasoning agents.

This endpoint runs when called by the authenticated owner. It is not yet an unattended scheduled D1 job. Do not describe it as autonomous until a secured scheduler invokes it and successful scheduled runs are observed.
