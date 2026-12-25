from pathlib import Path
import re
import sys
import subprocess

root = Path(__file__).resolve().parents[1]
repo = root.parent


def changed_paths() -> set[Path]:
    paths: set[Path] = set()
    commands = [
        ['git', '-C', str(repo), 'diff', '--name-only', 'origin/main...HEAD'],
        ['git', '-C', str(repo), 'diff', '--name-only'],
        ['git', '-C', str(repo), 'diff', '--cached', '--name-only'],
        ['git', '-C', str(repo), 'ls-files', '--others', '--exclude-standard'],
    ]
    for command in commands:
        result = subprocess.run(command, capture_output=True, text=True, check=False)
        for name in result.stdout.splitlines():
            name = name.strip()
            if name.startswith('mobile/'):
                paths.add(repo / name)
    return paths


files = []
for path in changed_paths():
    if path.suffix != '.dart':
        continue
    if path.exists():
        files.append(path)

if not files:
    print('Mobile architecture guard passed (no changed Dart files)')
    sys.exit(0)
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

if failures:
    print('Mobile architecture guard failed:')
    for failure in failures:
        print(f'  - {failure}')
    sys.exit(1)
print('Mobile architecture guard passed')
