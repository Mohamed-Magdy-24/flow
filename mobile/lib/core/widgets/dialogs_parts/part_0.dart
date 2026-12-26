part of '../dialogs.dart';

/// Capability-gated actions. Every widget here is only built when the account holds the capability
/// (`/me` effective map); the server enforces each one again.

/// Bottom sheet that lists the staff directory and returns the chosen user id.
Future<String?> pickPerson(BuildContext context, {String? title}) {
  final t = context.read<LocaleCubit>().state;
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Palette.surface,
    builder: (_) => BlocProvider(
      create: (context) => ResourceCubit<List<PayloadDto>>(
        context.read<CollaborationRepository>().directory,
      ),
      child: _PersonSheet(title: title ?? t('g.choose')),
    ),
  );
}

class _PersonSheet extends StatefulWidget {
  const _PersonSheet({required this.title});
  final String title;
  @override
  State<_PersonSheet> createState() => _PersonSheetState();
}

class _PersonSheetState extends State<_PersonSheet> {
  final _q = TextEditingController();
  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Tk.s4,
        Tk.s4,
        Tk.s4,
        MediaQuery.of(context).viewInsets.bottom + Tk.s4,
      ),
      child: SizedBox(
        // 460 on a tall phone; on a short screen or with the keyboard up the
        // sheet shrinks and its list scrolls instead of overflowing.
        height: () {
          final screen = MediaQuery.sizeOf(context).height;
          final keyboard = MediaQuery.of(context).viewInsets.bottom;
          // 460 on a tall phone; never taller than the space actually left
          // above the keyboard, even on a short landscape screen.
          final available = screen - keyboard - Tk.s4 * 2;
          return (screen * 0.85 - keyboard)
              .clamp(0.0, 460.0)
              .clamp(0.0, available < 0 ? 0.0 : available);
        }(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(LucideIcons.users, size: 18),
                const SizedBox(width: Tk.s2),
                Expanded(
                  child: Text(
                    widget.title,
                    style: flowText(Tk.tLg, w: FontWeight.w600),
                  ),
                ),
              ],
            ),
            const SizedBox(height: Tk.s3),
            FlowField(
              label: t('search'),
              controller: _q,
              rtlAware: true,
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: Tk.s3),
            Expanded(
              child:
                  BlocBuilder<
                    ResourceCubit<List<PayloadDto>>,
                    ResourceState<List<PayloadDto>>
                  >(
                    builder: (context, state) {
                      if (state is ResourceLoading<List<PayloadDto>>) {
                        return const FlowLoadingView(inCard: true);
                      }
                      if (state is ResourceFailed<List<PayloadDto>>) {
                        return FlowErrorView(
                          message: state.failure.sentence(t),
                        );
                      }
                      final q = _q.text.trim().toLowerCase();
                      final rows = (state as ResourceLoaded<List<PayloadDto>>)
                          .data
                          .where(
                            (u) =>
                                q.isEmpty ||
                                '${u['fullName']}'.toLowerCase().contains(q),
                          )
                          .toList();
                      return ListView.builder(
                        itemCount: rows.length,
                        itemBuilder: (context, index) {
                          final u = rows[index];
                          return Padding(
                            padding: const EdgeInsets.only(bottom: Tk.s2),
                            child: FlowCard(
                              padding: const EdgeInsets.all(Tk.s3),
                              onTap: () => Navigator.pop(context, '${u['id']}'),
                              child: Row(
                                children: [
                                  Icon(
                                    LucideIcons.user,
                                    size: 16,
                                    color: Palette.muted,
                                  ),
                                  const SizedBox(width: Tk.s3),
                                  Expanded(
                                    child: Text(
                                      Strings.iso('${u['fullName']}'),
                                      style: flowText(Tk.tSm),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      );
                    },
                  ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Asks for a block of text (reason, note, announcement). Returns null when cancelled.
Future<List<String>?> askFields(
  BuildContext context,
  Strings t, {
  required IconData icon,
  required String title,
  String? body,
  required List<String> labels,
  int minLen = 1,
}) {
  final ctls = [for (final _ in labels) TextEditingController()];
  return showDialog<List<String>>(
    context: context,
    builder: (c) => StatefulBuilder(
      builder: (c, set) => AlertDialog(
        title: Row(
          children: [
            Icon(icon, size: 18),
            const SizedBox(width: Tk.s2),
            Expanded(
              child: Text(title, style: flowText(Tk.tLg, w: FontWeight.w600)),
            ),
          ],
        ),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (body != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: Text(
                    body,
                    style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                  ),
                ),
              for (var i = 0; i < labels.length; i++)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: FlowField(
                    label: labels[i],
                    controller: ctls[i],
                    rtlAware: true,
                    onChanged: (_) => set(() {}),
                  ),
                ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: Text(t('cancel')),
          ),
          FilledButton(
            onPressed: ctls.first.text.trim().length >= minLen
                ? () => Navigator.pop(c, [for (final x in ctls) x.text.trim()])
                : null,
            child: Text(t('g.send')),
          ),
        ],
      ),
    ),
  );
}

Future<bool> confirmDialog(
  BuildContext context,
  Strings t, {
  required IconData icon,
  required String title,
  required String body,
  bool danger = false,
}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (c) => AlertDialog(
      title: Row(
        children: [
          Icon(icon, size: 18, color: danger ? Palette.danger : Palette.text),
          const SizedBox(width: Tk.s2),
          Expanded(
            child: Text(title, style: flowText(Tk.tLg, w: FontWeight.w600)),
          ),
        ],
      ),
      content: SingleChildScrollView(
        child: Text(
          body,
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(c, false),
          child: Text(t('cancel')),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(c, true),
          child: Text(t('g.done')),
        ),
      ],
    ),
  );
  return ok == true;
}

/// One tappable action row inside a card: icon, label, chevron.
class ActionTile extends StatelessWidget {
  const ActionTile({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.danger = false,
  });
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool danger;
  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(Tk.rMd),
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: Tk.s3),
      child: Row(
        children: [
          Icon(icon, size: 18, color: danger ? Palette.danger : Palette.text),
          const SizedBox(width: Tk.s3),
          Expanded(
            child: Text(
              label,
              style: flowText(
                Tk.tSm,
                w: FontWeight.w500,
                color: danger ? Palette.danger : Palette.text,
              ),
            ),
          ),
          Icon(LucideIcons.chevronRight, size: 16, color: Palette.subtle),
        ],
      ),
    ),
  );
}

/// Zip of all attachments, shown with files.downloadBulk.
Future<void> downloadZip(
  BuildContext context,
  String docId,
  String number,
) async {
  final docs = context.read<DocumentRepository>();
  final notice = context.read<NoticeCubit>();
  try {
    final bytes = await docs.attachmentsZip(docId);
    try {
      await fp.FilePicker.saveFile(
        fileName: '$number.zip',
        bytes: Uint8List.fromList(bytes),
      );
    } catch (_) {}
  } catch (e) {
    notice.fail(e);
  }
}

/// Transitional: shows an already localized message. Screens still on the old structure use it until they move to NoticeCubit.
void gToast(BuildContext c, String m) =>
    ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text(m)));

/// Announcement (communication.announce).
Future<void> announceSheet(BuildContext context) async {
  final t = context.read<LocaleCubit>().state;
  final collab = context.read<CollaborationCubit>();
  final r = await askFields(
    context,
    t,
    icon: LucideIcons.megaphone,
    title: t('g.announceTitle'),
    labels: [t('g.announceSubject'), t('g.note')],
  );
  if (r == null) return;
  await collab.announce(r[0], r[1]);
}

/// Ask a delegation manager for a delegation (delegations.selfRequest).
Future<void> delegationRequest(BuildContext context) async {
  final t = context.read<LocaleCubit>().state;
  final collab = context.read<CollaborationCubit>();
  final r = await askFields(
    context,
    t,
    icon: LucideIcons.userCheck,
    title: t('g.requestDelegation'),
    body: t('g.requestDelegationBody'),
    labels: [t('g.note')],
  );
  if (r == null) return;
  await collab.requestDelegation(r[0]);
}

/// The account's own audit trail (security.ownAudit).
