# Step 2 fixtures

- `design/`: minimum inputs derived directly from the frozen contract.
- `legacy/`: minimized and anonymized structures from the read-only `sources/` applications and `docs/data` samples.
- `regression/`: malformed or contradictory inputs that must remain permanent after the corresponding failure is identified.
- `generated/`: generation instructions only; randomized cases use the fixed Vitest seed and are not committed as changing golden files.

The fixture files are inputs, not expected results. Tests state expected behavior explicitly and cite stable P0S2 test IDs.
