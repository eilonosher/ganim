#!/usr/bin/env bash
# Run suite, surface failing test names as GitHub annotations (logs need auth, annotations don't).
# The browser tests load the Firebase SDK from gstatic and drive real emulators, so a file can fail
# once on a slow runner. A file that fails is run once more on its own: it passes only if the rerun
# passes, and a pass on rerun is still reported as a warning so flaky tests stay visible.
# TAP output is forced because the retry and the annotations read `not ok` lines (Node 23+ defaults to spec).
set -o pipefail
FILES=${GANIM_TEST_FILES:-"tests/policies.test.js tests/policies.e2e.test.js tests/boards.e2e.test.js tests/e2e.test.js tests/teacher-flow.test.js tests/edge.test.js tests/deep.test.js tests/strict.test.js tests/android.test.js tests/demo.test.js tests/theme.test.js tests/attendance.test.js tests/logo.test.js tests/backup.test.js tests/env-dev.test.js tests/dev-qa.test.js tests/lab.test.js tests/relay.test.js tests/relay-server.test.js tests/worker.test.js tests/alerts-enablement.test.js tests/security-audit.test.js tests/mgr-onboarding-dev.test.js"}
LOG=${TMPDIR:-/tmp}/ganim-test.log
annotate() {
  grep -E '^\s*not ok ' "$1" | head -30 | while IFS= read -r line; do echo "::$2::$line"; done
  grep -A12 -E '^\s*not ok ' "$1" | grep -E "^\s+(error|location):" | head -40 | while IFS= read -r line; do echo "::$2::$line"; done
}
firebase emulators:exec --only auth,firestore --project eilontomerrest "node --test --test-reporter=tap --test-concurrency=1 $FILES" 2>&1 | tee "$LOG"
code=${PIPESTATUS[0]}
[ "$code" -eq 0 ] && exit 0
failed=$(grep -A6 -E '^\s*not ok ' "$LOG" | grep -oE "tests/[A-Za-z0-9._-]+\.test\.js" | sort -u | tr '\n' ' ')
if [ -z "$failed" ]; then annotate "$LOG" error; exit "$code"; fi
echo "::warning::rerunning failed files once: $failed"
firebase emulators:exec --only auth,firestore --project eilontomerrest "node --test --test-reporter=tap --test-concurrency=1 $failed" 2>&1 | tee "$LOG.rerun"
code=${PIPESTATUS[0]}
if [ "$code" -ne 0 ]; then annotate "$LOG.rerun" error; else annotate "$LOG" warning; fi
exit "$code"
