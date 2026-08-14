# Regression catalog

`catalog.json` is the machine-readable registry for failures owned by the cross-package gate.

When a new failure is found:

1. Add the next stable test number to the frozen test design and traceability matrix before changing `nextId`.
2. Record its source, requirement references, affected repository, executable command, fixture, minimal reproduction, first failing version and eventual fixed version/commit.
3. Keep the status factual: `pending`, `blocked`, `fail` or `pass`. A case becomes `pass` only after its gate observes the failure and the restored sample succeeds.
4. Keep the regression in the owning package verify or the cross-package failure/consumer gate. Do not use `skip`, `todo` or focused tests to obtain a passing result.

Synthetic fault injections use the package version under test for both version fields and explain the distinction in `versionContext`; this does not claim a published defective version existed.
