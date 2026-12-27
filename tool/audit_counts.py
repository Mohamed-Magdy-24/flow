"""Audit ratchet: every count pinned at its current value (2026-12-27).

Zero-tolerance: any increase fails. Baselines only move down as debt is
fixed; mobile_part/web_part are at 0 and must stay there. `payload` is
report-only (more PayloadDto boundary refs is DTO adoption, not debt).
Run from anywhere: python3 tool/audit_counts.py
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
    'raw_index': cnt(r"\['[A-Za-z_]", ['mobile/lib'], '*.dart'),
    'payload': cnt(r'PayloadDto', ['mobile/lib'], '*.dart'),
    'pres_part': cnt(r'^part( of)? ', ['mobile/lib'], '*.dart', pres),
    'pres_extension': cnt(r'^extension ', ['mobile/lib'], '*.dart', pres),
    'pres_dynamic': cnt(r'\bdynamic\b', ['mobile/lib'], '*.dart', pres),
    'pres_raw_index': cnt(r"\['[A-Za-z_]", ['mobile/lib'], '*.dart', pres),
    'pres_section_part_helper': cnt(r'class \w*(?:Section|Part|Helper)\w*', ['mobile/lib'], '*.dart', pres),
    'pres_widget_methods': cnt(r'^\s+Widget\s+(?!build\b)\w+\s*\(', ['mobile/lib'], '*.dart', pres),
    'web_part': len([p for p in (R / 'web/src').rglob('*') if p.is_file() and any(x.endswith('_parts') for x in p.parts)]),
    'backend_part': len([p for p in (R / 'backend/src').rglob('*') if p.is_file() and any(x.endswith('_parts') for x in p.parts)]),
    'web_status_literals': cnt(r"(?:\bstatus\s*===?\s*'|status:\s*')", ['web/src'], '*.ts', non_test)
    + cnt(r"(?:\bstatus\s*===?\s*'|status:\s*')", ['web/src'], '*.tsx', non_test),
    'useState': cnt(r'useState', ['web/src']),
    'record': cnt(r'Record<', ['web/src', 'backend/src']),
    'status': cnt(r"status: '", ['web/src', 'backend/src']),
}
# Pinned 2026-12-27 at current counts; only ever lower these.
base = {
    'mobile_part': 0, 'extensions': 2, 'raw_index': 88,
    'pres_part': 0, 'pres_extension': 0, 'pres_dynamic': 8, 'pres_raw_index': 26,
    'pres_section_part_helper': 6, 'pres_widget_methods': 1,
    'web_part': 0, 'backend_part': 0, 'web_status_literals': 64,
    'useState': 307, 'record': 64, 'status': 109,
}
print(json.dumps(counts))
bad = {k: (v, base[k]) for k, v in counts.items() if k in base and v > base[k]}
print('ratchet_exceeded', bad)
sys.exit(1 if bad else 0)
