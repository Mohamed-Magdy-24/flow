from pathlib import Path
import re
import sys
import argparse

root = Path(__file__).resolve().parents[1]
web_src = root / 'web/src'

parser = argparse.ArgumentParser(description='Check hand-written web architecture constraints')
parser.add_argument('--all', action='store_true', help='check all hand-written files')
args = parser.parse_args()

# Generated route and i18n assets are exempt. They are produced by their tools
# and must not be hand-split.
generated = {
    'web/src/routeTree.gen.ts',
}

failures = []

for path in web_src.rglob('*'):
    if not path.is_file() or path.suffix not in ('.ts', '.tsx'):
        continue
    relative = path.relative_to(root).as_posix()
    if relative in generated:
        continue
    text = path.read_text(encoding='utf-8')
    lines = text.splitlines()
    if len(lines) > 200:
        failures.append(f'{path.relative_to(root)}: {len(lines)} lines (limit 200)')
    for match in re.finditer(r'(?:export\s+)?(?:function|const)\s+\w+\s*(?:<[^>]+>)?\s*(?:\([^)]*\)|=\s*\([^)]*\)\s*=>)\s*\{', text, re.S):
        start = text.count('\n', 0, match.start()) + 1
        depth = 0
        end = match.end()
        in_string = False
        quote = ''
        for i in range(match.end() - 1, len(text)):
            char = text[i]
            if char in ("'", '"', '`'):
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
        if end_line - start + 1 > 80:
            failures.append(f'{path.relative_to(root)}: component/function at line {start} exceeds 80 lines')

if failures:
    print('Web architecture guard failed:')
    for failure in failures:
        print(f'  - {failure}')
    sys.exit(1)
print('Web architecture guard passed')
