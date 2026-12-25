from pathlib import Path
import re
import sys
import subprocess

root = Path(__file__).resolve().parents[1]


def changed_paths() -> set[Path]:
    paths: set[Path] = set()
    commands = [
        ['git', '-C', str(root), 'diff', '--name-only', 'origin/main...HEAD'],
        ['git', '-C', str(root), 'diff', '--name-only'],
        ['git', '-C', str(root), 'diff', '--cached', '--name-only'],
        ['git', '-C', str(root), 'ls-files', '--others', '--exclude-standard'],
    ]
    for command in commands:
        result = subprocess.run(command, capture_output=True, text=True, check=False)
        for name in result.stdout.splitlines():
            name = name.strip()
            if name.startswith('web/src/') and name.endswith(('.ts', '.tsx')):
                paths.add(root / name)
    return paths


files = [path for path in changed_paths() if path.exists()]
if not files:
    print('Web architecture guard passed (no changed TypeScript files)')
    sys.exit(0)

generated = (
    'web/src/routeTree.gen.ts',
)
failures = []

for path in files:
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
