#!/usr/bin/env bash
# Run suite, surface failing test names as GitHub annotations (logs need auth, annotations don't)
set -o pipefail
firebase emulators:exec --only auth,firestore --project eilontomerrest "node --test --test-concurrency=1 tests/policies.test.js tests/policies.e2e.test.js tests/boards.e2e.test.js tests/e2e.test.js tests/teacher-flow.test.js tests/edge.test.js tests/deep.test.js tests/strict.test.js tests/android.test.js tests/demo.test.js tests/theme.test.js tests/attendance.test.js tests/logo.test.js tests/backup.test.js tests/env-dev.test.js tests/dev-qa.test.js tests/lab.test.js tests/relay.test.js tests/relay-server.test.js tests/worker.test.js tests/alerts-enablement.test.js tests/security-audit.test.js tests/mgr-onboarding-dev.test.js" 2>&1 | tee /tmp/ganim-test.log
code=${PIPESTATUS[0]}
if [ "$code" -ne 0 ]; then
  grep -E '^✖ ' /tmp/ganim-test.log | head -30 | while IFS= read -r line; do echo "::error::$line"; done
  grep -A3 -E '^✖ failing' /tmp/ganim-test.log | head -40 | while IFS= read -r line; do echo "::error::$line"; done
fi
exit "$code"
