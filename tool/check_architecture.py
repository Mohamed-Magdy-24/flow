"""Zero-tolerance architecture guard (web + mobile + backend _parts).

Rules with zero current violations are absolute bans. Rules with existing
debt are exact allowlists / per-file ratchets pinned at the current count:
any new violation, in any file, fails; fixing debt only ever lowers a pin.
Run: python3 tool/check_architecture.py --all
"""
from pathlib import Path
import argparse
import re
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description='Check hand-written architecture constraints')
parser.add_argument('--all', action='store_true', help='check all hand-written files')
parser.parse_args()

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


def rel(path):
    return path.relative_to(root).as_posix()


def code_only(text):
    """Blank strings/comments (keeping newlines and template ${} code) so
    brace counting is not fooled by braces inside literals."""
    out, stack, i, n = [], [('code', None)], 0, len(text)
    while i < n:
        mode, depth = stack[-1]
        char, pair = text[i], text[i:i + 2]
        if mode == 'code':
            if pair == '//':
                stack.append(('line', None)); out += '  '; i += 2
            elif pair == '/*':
                stack.append(('block', None)); out += '  '; i += 2
            elif char in ("'", '"', '`'):
                stack.append((char, None)); out.append(' '); i += 1
            elif char == '{' and depth is not None:
                stack[-1] = ('code', depth + 1); out.append(char); i += 1
            elif char == '}' and depth == 0:  # closes a template ${}
                stack.pop(); out.append(' '); i += 1
            elif char == '}' and depth:
                stack[-1] = ('code', depth - 1); out.append(char); i += 1
            else:
                out.append(char); i += 1
        elif mode in ("'", '"'):
            if char == '\\':
                out += '  '; i += 2
            elif char == mode or char == '\n':
                stack.pop(); out.append(' ' if char != '\n' else '\n'); i += 1
            else:
                out.append(' '); i += 1
        elif mode == '`':
            if char == '\\':
                out += '  '; i += 2
            elif pair == '${':
                stack.append(('code', 0)); out += '  '; i += 2
            elif char == '`':
                stack.pop(); out.append(' '); i += 1
            else:
                out.append('\n' if char == '\n' else ' '); i += 1
        elif mode == 'line':
            if char == '\n':
                stack.pop(); out.append('\n')
            else:
                out.append(' ')
            i += 1
        else:  # block comment
            if pair == '*/':
                stack.pop(); out += '  '; i += 2
            else:
                out.append('\n' if char == '\n' else ' '); i += 1
    return ''.join(out)


# --- Web: component/function bodies <= 80 lines ---
for path in sorted((root / 'web/src').rglob('*')):
    if not path.is_file() or path.suffix not in ('.ts', '.tsx') or rel(path) in generated:
        continue
    text = code_only(path.read_text(encoding='utf-8'))
    pattern = r'(?:export\s+)?(?:default\s+)?(?:function|const)\s+\w+\s*(?:<[^>]+>)?\s*(?:\([^)]*\)|=\s*\([^)]*\)\s*=>)\s*\{'
    for match in re.finditer(pattern, text, re.S):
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
            failures.append(f'{rel(path)}: component/function at line {start} is {span} lines (limit 80)')

# --- Mobile DTO boundary: raw maps only inside PayloadDto ---
mobile_lib = root / 'mobile' / 'lib'
dart = {p: p.read_text(encoding='utf-8') for p in sorted(mobile_lib.rglob('*.dart'))}
for path, text in dart.items():
    if 'Map<String, dynamic>' in text and not rel(path).endswith('core/domain/payload_dto.dart'):
        failures.append(f'{rel(path)}: raw Map<String, dynamic> boundary; use PayloadDto/feature DTO')
    if 'JsonMap' in text:
        failures.append(f'{rel(path)}: JsonMap boundary is retired; use PayloadDto')
    if re.search(r'^part( of)? ', text, re.M):
        failures.append(f'{rel(path)}: part/part-of banned in mobile/lib (0 allowed)')
    if 'BlocBuilder<' in text:
        failures.append(f'{rel(path)}: BlocBuilder forbidden, use BlocSelector')

# --- Stateful: must own a disposable lifecycle, or be exact-listed here ---
# Isolated ephemeral state that cannot live in a Cubit without changing
# behaviour. Any new entry needs the same justification; stale entries fail.
ISOLATED_STATEFUL = {
    'FlowMaterialApp',  # app root: router + push/locale lifecycle
    'FlowRefreshIndicator',  # pull gesture physics
    'SignaturePad',  # drawing strokes
    'AccessRequestsView',  # sheet-local load/selection
    '_RequestAccessView',  # card-local asking/cancelling
    'BlockerHolderChip',  # chip-local photo future
    'DocumentApproveDialog',  # dialog-local drawn signature
    'TimelineSignatureImage',  # image-local bytes future
    'AccessSheet',  # sheet-local form selection
    'DocTypeEditorForm',  # form-local draft/saving
    'DelegationForm',  # sheet-local delegate/date selection
    'RolesSheet',  # sheet-local role selection
    'UserSitesSheet',  # sheet-local site selection
    'CycleVersionsPanel',  # panel-local versions future
    'ShareFilterSheet',  # sheet-local share target selection
}
STATEFUL_OWNERS = ('Controller', 'FocusNode', 'Timer', 'Animation',
                   'StreamSubscription', 'GlobalKey', 'ValueNotifier', 'addListener')
seen_stateful = set()
for path, text in dart.items():
    for match in re.finditer(r'class (\w+) extends StatefulWidget', text):
        name = match.group(1)
        seen_stateful.add(name)
        if name in ISOLATED_STATEFUL:
            continue
        state = re.search(r'class _?' + re.escape(name) + r'State\s+extends\s+State<' + re.escape(name) + r'>', text)
        body = ''
        if state:  # bound to this file/class: no bleed into neighbours
            nxt = re.search(r'\nclass \w+', text[state.end():])
            body = text[state.start():state.end() + nxt.start() if nxt else len(text)]
        if not any(owner in body for owner in STATEFUL_OWNERS):
            failures.append(f'{rel(path)}: {name} StatefulWidget owns no controller/lifecycle; use Cubit/Stateless')
for stale in sorted(ISOLATED_STATEFUL - seen_stateful):
    failures.append(f'ISOLATED_STATEFUL stale entry {stale}: remove it from tool/check_architecture.py')

# --- Presentation bans: extensions, Section/Part/Helper, widget methods ---
# Exact allowlists of the remaining debt; anything new fails.
ALLOWED_SECTION_CLASSES = {  # rename to a real widget name to retire
    'PortalConnectionsSection', 'SignatureSection', 'OutboundDestinationsSection',
    'TrackingStuckSection', 'TrackingWorkloadSection',
}
ALLOWED_WIDGET_METHODS = {  # (file, method): extract a widget class to retire
    ('mobile/lib/features/home/presentation/views/home_screen_widgets/home_count_tiles.dart', 'tile'),
}
seen_sections, seen_methods = set(), set()
# Per-file ratchets pinned at current counts; a new file or any increase fails.
PRES_DYNAMIC = {
    'mobile/lib/features/documents/presentation/cubit/document_loader.dart': 2,
    'mobile/lib/features/documents/presentation/dtos/document_payload_rows.dart': 1,
    'mobile/lib/features/documents/presentation/dtos/new_document_form_dto.dart': 1,
    'mobile/lib/features/documents/presentation/views/new_document_screen_widgets/new_document_save.dart': 1,
    'mobile/lib/features/settings/presentation/cubit/guide_cubit.dart': 1,
    'mobile/lib/features/settings/presentation/views/guide_targets.dart': 2,
}
PRES_RAW_INDEX = {
    'mobile/lib/features/documents/presentation/dtos/new_document_validation_dto.dart': 5,
    'mobile/lib/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_factory.dart': 2,
    'mobile/lib/features/settings/presentation/cubit/account_cubit.dart': 2,
    'mobile/lib/features/settings/presentation/cubit/guide_cubit.dart': 1,
    'mobile/lib/features/settings/presentation/cubit/signature_cubit.dart': 5,
    'mobile/lib/features/settings/presentation/dtos/doc_type_editor_draft.dart': 2,
    'mobile/lib/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_form.dart': 1,
    'mobile/lib/features/settings/presentation/views/guide_targets.dart': 8,
}
for path, text in dart.items():
    if '/presentation/' not in rel(path):
        continue
    if re.search(r'^extension ', text, re.M):
        failures.append(f'{rel(path)}: extension banned in presentation (0 allowed)')
    for name in re.findall(r'class (\w*(?:Section|Part|Helper)\w*)', text):
        base = name.lstrip('_').removesuffix('State')
        seen_sections.add(base)
        if base not in ALLOWED_SECTION_CLASSES:
            failures.append(f'{rel(path)}: class {name} Section/Part/Helper name banned; use a real widget name')
    for method in re.findall(r'^\s+Widget\s+(?!build\b)(\w+)\s*\(', text, re.M):
        seen_methods.add((rel(path), method))
        if (rel(path), method) not in ALLOWED_WIDGET_METHODS:
            failures.append(f'{rel(path)}: widget method {method}() banned; extract a named widget class')
    for label, pattern, pins in (('dynamic', r'\bdynamic\b', PRES_DYNAMIC),
                                 ('raw index', r"\['[A-Za-z_]", PRES_RAW_INDEX)):
        count = len(re.findall(pattern, text))
        if count > pins.get(rel(path), 0):
            failures.append(f'{rel(path)}: {label} in presentation {count} > pinned {pins.get(rel(path), 0)}; use a DTO/enum')
for stale in sorted(ALLOWED_SECTION_CLASSES - seen_sections):
    failures.append(f'ALLOWED_SECTION_CLASSES stale entry {stale}: remove it')
for stale in sorted(ALLOWED_WIDGET_METHODS - seen_methods):
    failures.append(f'ALLOWED_WIDGET_METHODS stale entry {stale}: remove it')

# --- _parts: web absolute ban (0), backend pinned ratchet ---
for path in sorted((root / 'web/src').rglob('*')):
    if path.is_file() and any(part.endswith('_parts') for part in path.parts):
        failures.append(f'{rel(path)}: web _parts banned (0 allowed); use a named module folder')
BACKEND_PARTS_PIN = 0  # files under backend/src/**/*_parts/; absolute ban
backend_parts = [p for p in (root / 'backend/src').rglob('*')
                 if p.is_file() and any(part.endswith('_parts') for part in p.parts)]
if len(backend_parts) > BACKEND_PARTS_PIN:
    failures.append(f'backend _parts files {len(backend_parts)} > pinned {BACKEND_PARTS_PIN}; use a named module')

# --- Web status literals: per-file ratchet (non-test) ---
# Sanctioned homes (shared/api/types, documentStatusView) are pinned too, so
# literals cannot spread; render code reads named flags/DTOs instead.
WEB_STATUS_PINS = {
    'web/src/features/approvals/ApprovalsPage/useApprovalsPage.ts': 3,
    'web/src/features/archive/ArchivePage/archiveImportReport.ts': 1,
    'web/src/features/documents/cycleGraphState/createCycleGraphContext.ts': 4,
    'web/src/features/documents/documentStatusView.ts': 9,
    'web/src/features/eta/EtaPaperPage/EtaPaperPage.tsx': 2,
    'web/src/features/eta/EtaPreviewCard.tsx': 6,
    'web/src/features/home/HomePage/HomePageView.tsx': 4,
    'web/src/features/settings/ConfigurationTransferPage/ConfigurationTransferCards.tsx': 2,
    'web/src/features/settings/UsersPage/UsersTable.tsx': 3,
    'web/src/features/settings/automation/RunsPage/RunBody.tsx': 3,
    'web/src/features/settings/automation/RunsPage/RunVerdict.tsx': 9,
    'web/src/features/settings/automation/RunsPage/useRunStepColumns.tsx': 3,
    'web/src/features/settings/automation/WorkflowCanvasPage/WorkflowCanvasPage.tsx': 2,
    'web/src/features/settings/automation/WorkflowsPage/WorkflowViews.tsx': 5,
    'web/src/shared/api/types/AutomationTypes.ts': 4,
    'web/src/shared/api/types/CanvasAndIntegrationTypes.ts': 1,
    'web/src/shared/api/types/EtaAndNavisionTypes.ts': 3,
}
status_pattern = r"(?:\bstatus\s*===?\s*'|status:\s*')"
for path in sorted((root / 'web/src').rglob('*')):
    if not path.is_file() or path.suffix not in ('.ts', '.tsx') or '.test.' in path.name:
        continue
    count = len(re.findall(status_pattern, path.read_text(encoding='utf-8')))
    if count > WEB_STATUS_PINS.get(rel(path), 0):
        failures.append(f'{rel(path)}: status literals {count} > pinned {WEB_STATUS_PINS.get(rel(path), 0)}; use a status view/DTO')

# --- Every hand-written mobile/web file <= 200 lines (untracked included) ---
for base in ('mobile', 'web'):
    for path in sorted((root / base).rglob('*')):
        if not path.is_file() or path.suffix not in ('.dart', '.ts', '.tsx', '.js', '.jsx', '.css', '.py', '.json', '.arb', '.html'):
            continue
        name = rel(path)
        if name in generated or name.startswith(generated_prefixes) or name.endswith(generated_suffixes):
            continue
        if path.name in ('package-lock.json', 'pubspec.lock'):
            continue
        if any(part in ('node_modules', 'build', '.dart_tool') for part in path.parts):
            continue
        lines = len(path.read_text(errors='ignore').splitlines())
        if lines > 200:
            failures.append(f'{name}: {lines} lines (limit 200)')

# Generated ARB must match its hand-written parts.
arb = subprocess.run([sys.executable, str(root / 'tool/merge_arb.py'), '--check'],
                     cwd=root, capture_output=True, text=True)
if arb.returncode:
    failures.append('generated ARB stale: run python3 tool/merge_arb.py')

if failures:
    print('Architecture guard failed:')
    for failure in failures:
        print(f'  - {failure}')
    sys.exit(1)
print('Architecture guard passed')
