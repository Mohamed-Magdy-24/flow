from pathlib import Path
import re
import sys
import argparse

root = Path(__file__).resolve().parents[1]
repo = root.parent

parser = argparse.ArgumentParser(description='Check hand-written mobile architecture constraints')
parser.add_argument('--all', action='store_true', help='check all hand-written files')
parser.parse_args()

# Generated localization sources under core/l10n are produced by flutter gen-l10n
# and are intentionally exempt from the hand-written 200-line limit.
generated_l10n_prefix = 'mobile/lib/core/l10n/'
files = [
    path
    for directory in (repo / 'mobile/lib', repo / 'mobile/test')
    for path in directory.rglob('*.dart')
    if path.is_file()
]
failures = []

for path in files:
    if 'core/l10n' in path.as_posix():
        continue
    lines = path.read_text(encoding='utf-8').splitlines()
    if len(lines) > 200:
        failures.append(f'{path.relative_to(root)}: {len(lines)} lines (limit 200)')

    text = '\n'.join(lines)
    for match in re.finditer(r'Widget\s+build\s*\([^)]*\)\s*(?:async\s*)?\{', text):
        start = text.count('\n', 0, match.start()) + 1
        depth = 0
        end = match.end()
        in_string = False
        quote = ''
        i = match.end() - 1
        for i in range(match.end() - 1, len(text)):
            char = text[i]
            if char in ("'", '"'):
                if not in_string:
                    in_string = True
                    quote = char
                elif quote == char:
                    in_string = False
            elif not in_string:
                if char == '{':
                    depth += 1
                elif char == '}':
                    depth -= 1
                    if depth == 0:
                        end = i
                        break
        end_line = text.count('\n', 0, end) + 1
        build_lines = end_line - start + 1
        if build_lines > 80:
            failures.append(
                f'{path.relative_to(root)}: build at line {start} is '
                f'{build_lines} lines (limit 80)'
            )

# Ratchets: baselines may only move down (2026-12-26).
lib = root / "lib"
texts = {f: f.read_text(errors="ignore") for f in lib.rglob("*.dart")}
push = sum(t.count("Navigator.of(context).push") for t in texts.values())
stateful = sum("StatefulWidget" in t for t in texts.values())
maps = sum(t.count("Map<") for f, t in texts.items() if "features" in f.parts)
builders = sum(t.count("ListView.builder") for t in texts.values())
loading_views = sum(t.count("FlowLoadingView") for t in texts.values())
adhoc_loading = sum(t.count("Center(child: FlowLoading") for f, t in texts.items() if "features" in f.parts)
for name, got, limit in [("imperative push", push, 1), ("StatefulWidget files", stateful, 37), ("Map< in features", maps, 172)]:
    if got > limit:
        failures.append(f"ratchet {name}: {got} > baseline {limit}")
if builders < 4:
    failures.append(f"ratchet ListView.builder: {builders} < baseline 4")
if loading_views < 25:
    failures.append(f"ratchet FlowLoadingView: {loading_views} < baseline 25")
if adhoc_loading:
    failures.append(f"ratchet ad-hoc Center(FlowLoading) in features: {adhoc_loading} > 0")

if failures:
    print('Mobile architecture guard failed:')
    for failure in failures:
        print(f'  - {failure}')
    sys.exit(1)
print('Mobile architecture guard passed')
