"""Mobile architecture guard: file/build limits + ratchets pinned at current
counts (only move down). Also runs the repo guard (tool/check_architecture.py)
so presentation part-of/extension/Section/widget-method/dynamic/raw-index
bans are enforced in the mobile CI job too.
"""
from pathlib import Path
import argparse
import re
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
repo = root.parent
parser = argparse.ArgumentParser(description='Check hand-written mobile architecture constraints')
parser.add_argument('--all', action='store_true', help='check all hand-written files')
parser.parse_args()
failures = []


def code_only(text):
    """Blank Dart strings/comments (keeping newlines and ${} code) so brace
    counting is not fooled by apostrophes in comments or braces in literals."""
    out, stack, i, n = [], [('code', None)], 0, len(text)
    while i < n:
        mode, depth = stack[-1]
        char, pair, triple = text[i], text[i:i + 2], text[i:i + 3]
        if mode == 'code':
            if pair == '//':
                stack.append(('line', None)); out += '  '; i += 2
            elif pair == '/*':
                stack.append(('block', 1)); out += '  '; i += 2
            elif triple in ("'''", '"""'):
                stack.append((triple, None)); out += '   '; i += 3
            elif char in ("'", '"'):
                stack.append((char, None)); out.append(' '); i += 1
            elif char == '{' and depth is not None:
                stack[-1] = ('code', depth + 1); out.append(char); i += 1
            elif char == '}' and depth == 0:
                stack.pop(); out.append(' '); i += 1
            elif char == '}' and depth:
                stack[-1] = ('code', depth - 1); out.append(char); i += 1
            else:
                out.append(char); i += 1
        elif mode in ("'", '"', "'''", '"""'):
            if char == '\\' and len(mode) == 1:
                out += '  '; i += 2
            elif pair == '${':
                stack.append(('code', 0)); out += '  '; i += 2
            elif text.startswith(mode, i):
                stack.pop(); out += ' ' * len(mode); i += len(mode)
            elif char == '\n' and len(mode) == 1:
                stack.pop(); out.append('\n'); i += 1
            else:
                out.append('\n' if char == '\n' else ' '); i += 1
        elif mode == 'line':
            if char == '\n':
                stack.pop(); out.append('\n')
            else:
                out.append(' ')
            i += 1
        else:  # block comment (Dart block comments nest)
            if pair == '/*':
                stack[-1] = ('block', depth + 1); out += '  '; i += 2
            elif pair == '*/':
                if depth == 1:
                    stack.pop()
                else:
                    stack[-1] = ('block', depth - 1)
                out += '  '; i += 2
            else:
                out.append('\n' if char == '\n' else ' '); i += 1
    return ''.join(out)


# Generated localization sources under core/l10n are produced by flutter
# gen-l10n and are exempt from the hand-written 200-line limit.
files = [p for d in (repo / 'mobile/lib', repo / 'mobile/test')
         for p in d.rglob('*.dart') if p.is_file()]
for path in files:
    if 'core/l10n' in path.as_posix():
        continue
    lines = path.read_text(encoding='utf-8').splitlines()
    if len(lines) > 200:
        failures.append(f'{path.relative_to(root)}: {len(lines)} lines (limit 200)')
    text = code_only('\n'.join(lines))
    for match in re.finditer(r'Widget\s+build\s*\([^)]*\)\s*(?:async\s*)?\{', text):
        depth, end = 0, match.end()
        for i in range(match.end() - 1, len(text)):
            if text[i] == '{':
                depth += 1
            elif text[i] == '}':
                depth -= 1
                if depth == 0:
                    end = i
                    break
        start = text.count('\n', 0, match.start()) + 1
        span = text.count('\n', 0, end) + 1 - start + 1
        if span > 80:
            failures.append(f'{path.relative_to(root)}: build at line {start} is {span} lines (limit 80)')

# Ratchets pinned at current counts 2026-12-27; baselines only move down.
# StatefulWidget counted by class, not file (splitting files must not raise it).
lib = root / 'lib'
texts = {f: f.read_text(errors='ignore') for f in lib.rglob('*.dart')}
push = sum(t.count('Navigator.of(context).push') for t in texts.values())
stateful = sum(len(re.findall(r'class \w+ extends StatefulWidget', t)) for t in texts.values())
maps = sum(t.count('Map<') for f, t in texts.items() if 'features' in f.parts)
builders = sum(t.count('ListView.builder') for t in texts.values())
loading_views = sum(t.count('FlowLoadingView') for t in texts.values())
adhoc = sum(t.count('Center(child: FlowLoading') for f, t in texts.items() if 'features' in f.parts)
for name, got, limit in [('imperative push', push, 3), ('StatefulWidget classes', stateful, 49),
                         ('Map< in features', maps, 78)]:
    if got > limit:
        failures.append(f'ratchet {name}: {got} > baseline {limit}')
if builders < 4:
    failures.append(f'ratchet ListView.builder: {builders} < baseline 4')
if loading_views < 33:
    failures.append(f'ratchet FlowLoadingView: {loading_views} < baseline 33')
if adhoc:
    failures.append(f'ratchet ad-hoc Center(FlowLoading) in features: {adhoc} > 0')

# Repo-wide bans (presentation/web/backend) live in the root guard.
repo_guard = subprocess.run([sys.executable, str(repo / 'tool/check_architecture.py'), '--all'],
                            capture_output=True, text=True)
if repo_guard.returncode:
    failures += [line.strip()[2:] for line in repo_guard.stdout.splitlines()
                 if line.strip().startswith('- ')]

if failures:
    print('Mobile architecture guard failed:')
    for failure in failures:
        print(f'  - {failure}')
    sys.exit(1)
print('Mobile architecture guard passed')
