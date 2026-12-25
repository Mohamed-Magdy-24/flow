from pathlib import Path
import re
import sys
root = Path(__file__).resolve().parents[1]
files = [
    *root.glob('lib/**/*.dart'),
    *root.glob('test/**/*.dart'),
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

if failures:
    print('Mobile architecture guard failed:')
    for failure in failures:
        print(f'  - {failure}')
    sys.exit(1)
print('Mobile architecture guard passed')
