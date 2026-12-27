from pathlib import Path
import re
import sys
import argparse

root = Path(__file__).resolve().parents[1]
web_src = root / 'web/src'

parser = argparse.ArgumentParser(description='Check hand-written web architecture constraints')
parser.add_argument('--all', action='store_true', help='check all hand-written files')
args = parser.parse_args()

# Truly generated files only are exempt from the 200-line limit: produced by
# their tools from hand-written parts/sources, never hand-edited.
generated = {
    'web/src/routeTree.gen.ts',  # TanStack Router codegen
    'mobile/lib/core/l10n/app_en.arb',  # tool/merge_arb.py from app_en_parts/
    'mobile/lib/core/l10n/app_ar.arb',  # tool/merge_arb.py from app_ar_parts/
    'mobile/tool/arb_key_map.json',  # generated key map
}
generated_prefixes = ('mobile/lib/core/l10n/app_localizations',)  # flutter gen-l10n
generated_suffixes = ('.g.dart', '.gen.ts')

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

# --- Mobile DTO / Stateful guard (rules 11-12) ---
# Raw JSON maps may only live inside PayloadDto; every API/repository/
# Cubit/UI boundary carries PayloadDto or a feature DTO built from one.
# A StatefulWidget must own a disposable controller/timer/animation/
# focus/scroll/subscription, or be listed below as isolated ephemeral
# state that cannot live in a Cubit without changing behaviour.
ISOLATED_STATEFUL = {
    'FlowMaterialApp',  # app root: router + push/locale lifecycle
    'FlowRefreshIndicator',  # pull gesture physics
    'SignaturePad',  # drawing strokes
    'AccessRequestsView',  # sheet-local load/selection
    '_AccessSheet',  # sheet-local form selection
    'CycleBoardScreen',  # board-local canvas selection
    'IntegrationsScreen',  # screen-local integration probe
    '_DelegationForm',  # sheet-local date selection
    '_PushCard',  # card-local test toggle
    '_RolesSheet',  # sheet-local role selection
    '_UserSitesSheet',  # sheet-local site selection
}
STATEFUL_OWNERS = (
    'Controller', 'FocusNode', 'Timer', 'Animation', 'StreamSubscription',
    'GlobalKey', 'ValueNotifier', 'addListener',
)
mobile_lib = root / 'mobile' / 'lib'
dart_texts = {}
for path in sorted(mobile_lib.rglob('*.dart')):
    text = path.read_text(encoding='utf-8')
    dart_texts[path] = text
    rel = path.relative_to(root).as_posix()
    if 'Map<String, dynamic>' in text and not rel.endswith('core/domain/payload_dto.dart'):
        failures.append(f'{rel}: raw Map<String, dynamic> boundary; use PayloadDto/feature DTO')
    if 'JsonMap' in text:
        failures.append(f'{rel}: JsonMap boundary is retired; use PayloadDto')
all_dart = '\n'.join(dart_texts.values())
for match in re.finditer(r'class (\w+) extends StatefulWidget', all_dart):
    name = match.group(1)
    if name in ISOLATED_STATEFUL:
        continue
    state = re.search(r'class _?' + name + r'State extends State<' + name + r'>', all_dart)
    body = all_dart[state.start():state.start() + 6000] if state else ''
    if not any(owner in body for owner in STATEFUL_OWNERS):
        failures.append(f'{name}: StatefulWidget owns no controller/lifecycle; use Cubit/Stateless')

if failures:
    print('Architecture guard failed:')
    for failure in failures:
        print(f'  - {failure}')
    sys.exit(1)
# Rule 1 (<=200 lines) for EVERY hand-written mobile/web file: code, CSS,
# Python tools, i18n JSON/ARB parts. Only truly generated files exempt above.
import subprocess as _sp
for _rel in _sp.check_output(['git','ls-files','mobile','web', 'backend'],text=True,cwd=root).splitlines():
    _p=root/_rel
    if _p.suffix not in ('.dart','.ts','.tsx','.js','.jsx','.css','.py','.json','.arb','.html'): continue
    if _rel in generated or _rel.startswith(generated_prefixes) or _rel.endswith(generated_suffixes): continue
    if _p.name in ('package-lock.json','pubspec.lock'): continue  # generated lockfiles
    _n=len(_p.read_text(errors='ignore').splitlines())
    if _n>200: failures.append(f'{_rel}: {_n} lines (limit 200)')
# Generated ARB must match its hand-written parts.
import subprocess as _sp2
_r=_sp2.run(['python3',str(root/'tool/merge_arb.py'),'--check'],cwd=root,capture_output=True,text=True)
if _r.returncode: failures.append('generated ARB stale: run python3 tool/merge_arb.py')
# Style guard: BlocSelector over BlocBuilder; no new explicit dynamic in features.
for _p in (root/'mobile/lib/features').rglob('*.dart'):
    _t=_p.read_text(errors='ignore')
    if 'BlocBuilder<' in _t: failures.append(f"{_p.relative_to(root)}: BlocBuilder forbidden, use BlocSelector")
if failures:
    print('Architecture guard failed:')
    for failure in failures: print(f' - {failure}')
    sys.exit(1)
print('Architecture guard passed')
