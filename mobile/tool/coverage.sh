#!/usr/bin/env bash
# Runs the mobile test suite with coverage and prints a line-coverage summary.
#
# Usage: mobile/tool/coverage.sh [MIN_LINES_PERCENT]
#
# `flutter test --coverage` writes coverage/lcov.info. The script totals the
# LH/LF records, prints the line-coverage percentage, and exits non-zero when
# it falls below MIN_LINES_PERCENT (argument wins over the MIN_COVERAGE env
# var; default 0 = report only). The package floor is documented in
# docs/COVERAGE.md — pass it here (CI does) to enforce it.
set -euo pipefail
cd "$(dirname "$0")/.."

MIN="${1:-${MIN_COVERAGE:-0}}"

flutter test --coverage

LCOV=coverage/lcov.info
if [[ ! -f "$LCOV" ]]; then
  echo "coverage: $LCOV was not produced" >&2
  exit 1
fi

read -r hit found <<< "$(awk -F: '/^LH:/{h+=$2} /^LF:/{f+=$2} END{print h+0, f+0}' "$LCOV")"
pct=$(awk -v h="$hit" -v f="$found" 'BEGIN{ if (f==0) print "0.00"; else printf "%.2f", (h/f)*100 }')
echo "mobile line coverage: ${pct}% (${hit}/${found} lines) — report: ${LCOV}"

if awk -v p="$pct" -v m="$MIN" 'BEGIN{ exit (p+0 >= m+0) ? 0 : 1 }'; then
  exit 0
fi
echo "coverage: ${pct}% is below the ${MIN}% floor (docs/COVERAGE.md)" >&2
exit 1
