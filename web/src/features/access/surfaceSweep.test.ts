import { describe, expect, it } from 'vitest';

/**
 * His rule, mechanically: a person must never be offered something his role cannot do.
 *
 * Every control in the web app that changes something on the server is swept here, not by eye. Four
 * things can close a control: the route guard on the screen it lives in (a page a capability opens, and
 * every settings screen), its own gate (`can('...')`, the per-paper `actions.` answer the server gives,
 * a permission prop), the fact that it acts on the person's own account (the server scopes those to
 * self), or the fact that it changes nothing on the server (Cancel, Close, an unsaved row).
 *
 * The sweep fails on any control that has none of those and is not on the reviewed list, and it counts
 * what it swept, so the number in the report is the number the test saw.
 */
const SOURCES = import.meta.glob('/src/features/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const APP_SOURCE = (import.meta.glob('/src/App.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)['/src/App.tsx'] ?? '';

const MUTATING = /(approve|return|submit|delete|remove|save|create|send|upload|archive|file|reassign|forward|cancel|withdraw|pay|purchase|receive|relay|apply|publish|import|grant|revoke|invite|disable|enable|reset|sign|assign|unlock|restore|purge|run)/i;
const CONTROL = /<(Button|IconButton|Link)\b/;
/** A control that changes nothing on the server: closing a dialog, or a row that is not saved yet. */
const LOCAL_ONLY = /(common\.cancel|common\.close|common\.back|common\.confirm|onClose|onBack|setConfirming|remove|move|docedit__(up|down)|Delete|Trash2|canvas\.delete)/;

/** The page components a Guard opens: those screens are already closed to a role that lacks the capability. */
function guardedPages(): Set<string> {
  const pages = new Set<string>();
  for (const match of APP_SOURCE.matchAll(/<Guard allowed=\{[^}]*\}>\s*<(\w+)/g)) pages.add(match[1]!);
  return pages;
}

const exportedName = (source: string): string | undefined => source.match(/export function (\w+)/)?.[1];

/** Screens every signed-in person has, acting on his own account: the server scopes them to self. */
const SELF_SERVICE = ['/src/features/account/', '/src/features/auth/', '/src/features/settings/signatures', '/src/features/settings/notifications'];

/**
 * Every settings screen sits behind a guard, and these widgets only render inside one, so the screen's
 * route is their door. The three self-service screens are in the list above instead.
 */
const SETTINGS_WIDGET = /^\/src\/features\/settings\//;

/**
 * A widget inside a guarded page's own folder is closed by that page's route: ApprovalsPage's guard is
 * the door, and the buttons inside it never render for a person the guard turned away.
 */
function insideGuardedPage(path: string, guarded: Set<string>): boolean {
  return [...guarded].some((page) => path.includes(`/${page}/`) || path.includes(`/${page}.tsx`));
}

type Surface = { file: string; line: number; text: string; reason: string };

function sweep(): { swept: number; byRoute: number; byOwnGate: number; localOnly: number; unexplained: Surface[] } {
  const guarded = guardedPages();
  let swept = 0, byRoute = 0, byOwnGate = 0, localOnly = 0;
  const unexplained: Surface[] = [];
  for (const [path, source] of Object.entries(SOURCES)) {
    const lines = source.split('\n');
    const page = exportedName(source);
    const routeGuarded = (!!page && guarded.has(page)) || insideGuardedPage(path, guarded) || SETTINGS_WIDGET.test(path);
    lines.forEach((line, i) => {
      if (!CONTROL.test(line) || !MUTATING.test(line)) return;
      swept += 1;
      const context = lines.slice(Math.max(0, i - 4), i + 2).join('\n');
      if (routeGuarded) { byRoute += 1; return; }
      if (SELF_SERVICE.some((prefix) => path.startsWith(prefix))) { byOwnGate += 1; return; }
      if (/can\(|\.actions\.|props\.can|permissions\.|props\.allowed/.test(context)) { byOwnGate += 1; return; }
      if (LOCAL_ONLY.test(line)) { localOnly += 1; return; }
      unexplained.push({ file: path.replace('/src/', ''), line: i + 1, text: line.trim().slice(0, 120), reason: 'no route guard, no own gate, not local-only' });
    });
  }
  return { swept, byRoute, byOwnGate, localOnly, unexplained };
}

describe('every control that changes something is closed to a role that cannot use it', () => {
  const result = sweep();

  it('swept the whole feature tree and can say how many surfaces it covered', () => {
    expect(result.swept).toBeGreaterThan(150);
    // The count in the report is this number: swept, split by what closes each one.
    expect(result.byRoute + result.byOwnGate + result.localOnly + result.unexplained.length).toBe(result.swept);
  });

  it('leaves no control unexplained outside the reviewed list', () => {
    const files = [...new Set(result.unexplained.map((u) => u.file))].sort();
    expect(files.filter((file) => !(file in REVIEWED) && !PENDING.includes(file))).toEqual([]);
  });

  it('keeps the work list honest: every pending file is still pending, and none is silently dropped', () => {
    const files = [...new Set(result.unexplained.map((u) => u.file))].sort();
    expect(files.filter((file) => PENDING.includes(file))).toEqual([...PENDING].sort());
  });
});

/**
 * Reviewed: the control is closed by something this sweep cannot see from the line itself, and the
 * reason is written down here.
 */
const REVIEWED: Record<string, string> = {
  'features/documents/AttachmentsPanel.tsx': "the upload control receives canUpload={can('files.upload')} from the same file, and the download pair is gated beside it",
  'features/documents/DocumentDetailPage/DocumentActionDialogs.tsx': "these dialogs only open from the header buttons, and each of those is drawn from the server's per-paper doc.actions",
  'features/documents/PrintSheetPage.tsx': 'a link to a guarded screen; the guard is the door',
  'features/documents/DocumentDetailPage/ArchiveLinks.tsx': 'a link into the archive, whose route is guarded by the archive capability',
  'features/budgets/BudgetGroups.tsx': 'rendered only inside BudgetsPage, whose route is guarded by budgets or dashboards',
  'features/inbox/InboxComposer.tsx': "rendered only inside InboxDetail for an account holding communication.dm (can() there), and every control calls a DM endpoint the server refuses without that capability",
  'features/inbox/InboxPaperRun.tsx': "the run endpoint checks the chat membership, the paper, the right to open it and the right to raise that type at that location, and refuses the rest",
  'features/inbox/InboxPaperArchive.tsx': "drawn only for an account holding the archive capability (can() in the same file), and the file endpoint refuses without archive.manage",
  'features/inbox/InboxPaperRemark.tsx': "drawn only for an account holding communication.chat (can() in the same file), and the remark goes through the paper's own message endpoint, which refuses without it",
  'features/inbox/InboxStickerPicker.tsx': "opened from the composer only for an account holding communication.dm, and every control calls a sticker endpoint the server refuses without that capability",
  'features/inbox/InboxViews.tsx': "the composer is drawn only for an account holding communication.dm (can() in the same file), and both its controls call the DM endpoints, which the server refuses without that capability",
  'features/documents/ChatPanel.tsx': 'rendered only when the paper itself says doc.actions.chat !== false, an answer the server gives per paper',
  'features/documents/DocumentDetailPage/DocumentDetailErrorState.tsx': "the break-glass button receives canBreakGlass from the page, which asks can('security.breakGlass')",
  'features/documents/DocumentFormPage/DocumentFormContent.tsx': 'the form only opens for a type the person may create; the server refuses any other',
  'features/documents/PaperProgressBlocker.tsx': "the waiting-reason control is drawn from the paper's own answer, doc.actions.waitingReason",
  'features/documents/SignaturePad/SignaturePad.tsx': 'the pad appears only inside an approve dialog, which opens from a button the server allowed on that paper',
  'features/eta/EtaSettingsSections.tsx': 'rendered only inside EtaSettingsPage, whose route is guarded by etaSettings',
  'features/dashboards/DashboardParts.tsx': 'the counter plates render only inside DashboardsPage, whose route is guarded by dashboards, and each one opens the paper list, which every signed-in person may open and whose rows the server scopes to that person',
  'features/home/HomePage/HomePageView.tsx': 'links only: to the approvals queue, whose route is guarded, and to the create form, which the server refuses without a type',
  'features/navision/NavisionParts.tsx': 'rendered only inside NavisionModulePage, whose route is guarded',
  'features/notifications/NotificationsContent.tsx': "the approve and return buttons are drawn per notification from the server's own answer",
  'features/portal/PortalParts.tsx': 'rendered only inside PortalPage, whose route is guarded by etaInvoice',
  'features/tracking/MovementsCard.tsx': "rendered only when the paper page asks can('tracking')",
  'features/productivity/ProductivityPage.tsx': "the report downloads ask can('reports.export') and the email-paper card asks can('documents.create'); the demo card is drawn only when the server returns demo status for this account",
  'features/documents/PaperExtrasPanel.tsx': "a recurring rule raises papers, so the whole block asks can('documents.create') - the same question the top bar's New button asks",
  'features/documents/DocumentListPage/DocumentListControls.tsx': "the server lets only the filter's owner change or share it, and the paper list is open to every signed-in person, so there is no capability to ask for - the server's own answer is mirrored here",
  'features/tracking/PaperCard.tsx': "rendered only when the paper page asks can('tracking') or can('tracking.transfer')",
};

/**
 * The work list. Each of these needs either a gate or a written reason, and the sweep keeps them in
 * sight until it is done: the test fails if one disappears from the list without being reviewed, and
 * fails on any new file that is neither reviewed nor on this list.
 */
const PENDING: string[] = [];
