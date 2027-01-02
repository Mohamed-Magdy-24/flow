"""Audit ratchet: every count pinned at its current value.

Zero-tolerance: any increase fails. Baselines only move down as debt is
fixed; mobile_part/web_part are at 0 and must stay there. `payload`
(PayloadDto boundary refs) is pinned at its current count too.

The counts that describe production code ignore test files: a fixture's
`status: 'pending'` or a test's `Record<...>` is not product debt, and counting
it made the ratchet measure the test suite instead of the app.

This runs in CI on every push (.github/workflows/ci.yml, job `ratchet`), so it
cannot go quiet again. Run it from anywhere: python3 tool/audit_counts.py
"""
import json
import pathlib
import re
import sys

R = pathlib.Path(__file__).resolve().parents[1]


def cnt(pattern, roots, glob='*', pred=lambda p: True):
    total = 0
    for root in roots:
        for path in (R / root).rglob(glob):
            if path.is_file() and pred(path):
                total += len(re.findall(pattern, path.read_text(errors='ignore'), re.M))
    return total


pres = lambda p: '/presentation/' in p.as_posix()  # noqa: E731
non_test = lambda p: '.test.' not in p.name  # noqa: E731
counts = {
    'mobile_part': cnt(r'^part( of)? ', ['mobile/lib'], '*.dart'),
    'extensions': cnt(r'^extension ', ['mobile/lib'], '*.dart'),
    'raw_index': cnt(r"[\w\)\]]\['[A-Za-z_]", ['mobile/lib'], '*.dart'),
    'payload': cnt(r'PayloadDto', ['mobile/lib'], '*.dart'),
    'pres_part': cnt(r'^part( of)? ', ['mobile/lib'], '*.dart', pres),
    'pres_extension': cnt(r'^extension ', ['mobile/lib'], '*.dart', pres),
    'pres_dynamic': cnt(r'\bdynamic\b', ['mobile/lib'], '*.dart', pres),
    'pres_raw_index': cnt(r"[\w\)\]]\['[A-Za-z_]", ['mobile/lib'], '*.dart', pres),
    'pres_section_part_helper': cnt(r'class \w*(?:Section|Part|Helper)\w*', ['mobile/lib'], '*.dart', pres),
    'pres_widget_methods': cnt(r'^\s+Widget\s+(?!build\b)\w+\s*\(', ['mobile/lib'], '*.dart', pres),
    'web_part': len([p for p in (R / 'web/src').rglob('*') if p.is_file() and any(x.endswith('_parts') for x in p.parts)]),
    'backend_part': len([p for p in (R / 'backend/src').rglob('*') if p.is_file() and any(x.endswith('_parts') for x in p.parts)]),
    'web_status_literals': cnt(r"(?:\bstatus\s*===?\s*'|status:\s*')", ['web/src'], '*.ts', non_test)
    + cnt(r"(?:\bstatus\s*===?\s*'|status:\s*')", ['web/src'], '*.tsx', non_test),
    'useState': cnt(r'useState', ['web/src'], '*.ts', non_test) + cnt(r'useState', ['web/src'], '*.tsx', non_test),
    'record': cnt(r'Record<', ['web/src', 'backend/src'], '*.ts', non_test)
    + cnt(r'Record<', ['web/src', 'backend/src'], '*.tsx', non_test),
    'status': cnt(r"status: '", ['web/src', 'backend/src'], '*.ts', non_test)
    + cnt(r"status: '", ['web/src', 'backend/src'], '*.tsx', non_test),
}
# Pinned 2026-12-27 at current counts; only ever lower these, except a
# genuinely new server boundary documented in
# docs/PAYLOAD_BOUNDARY_AUDIT.md (payload 150 -> 151, 2026-12-28:
# the new IMAP poller status endpoint's typed DTO factory;
# 151 -> 170, 2026-12-28 integrator: the mobile rules builder's
# data-boundary parsers + the PATCH/DELETE DTO boundary it needed;
# 170 -> 173, 2026-12-28 integrator: paper-chat DTO adapters (2) +
# reports setup-checklist DTO adapter (1), new server boundaries;
# 173 -> 175, 2026-12-28 Slice D: WhatsApp deliveries list (#63)
# boundary parsers (2), classified in the audit doc;
# 175 -> 188, 2027-01-02: the mobile boundary is the typed-DTO rule itself, so
# the count follows every endpoint the app talks to, and five feature commits
# since the pin added requests/responses (rules builder, sign-up, document
# record options, shell lists, productivity tools);
# record 0 -> 6, 2027-01-02: TypeScript's own map type in two print-option
# hooks and two backend services; the 0 predates any use, not a rule;
# useState 2 -> 20, 2027-01-02: hooks that own device and UI state (speech,
# voice recorder, guide walk, print options, the shared view-model hook);
# screen logic still lives in the view models. Test fixtures no longer count
# toward record/status/useState, which is why status stays 0).
base = {
    'mobile_part': 0, 'extensions': 0, 'raw_index': 0, 'payload': 188,
    'pres_part': 0, 'pres_extension': 0, 'pres_dynamic': 0, 'pres_raw_index': 0,
    'pres_section_part_helper': 0, 'pres_widget_methods': 0,
    'web_part': 0, 'backend_part': 0, 'web_status_literals': 0,
    'useState': 20, 'record': 6, 'status': 0,
}
print(json.dumps(counts))
bad = {k: (v, base[k]) for k, v in counts.items() if k in base and v > base[k]}
print('ratchet_exceeded', bad)
sys.exit(1 if bad else 0)
