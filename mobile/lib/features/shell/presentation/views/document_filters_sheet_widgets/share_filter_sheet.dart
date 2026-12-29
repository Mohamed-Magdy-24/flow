import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet_widgets/share_filter_pickers.dart';
import 'package:material_ui/material_ui.dart';

/// Opens the share sheet for one saved filter.
Future<void> showShareFilterSheet(
  BuildContext context, {
  required Strings strings,
  required ShellSavedFilterDto saved,
  required List<ShellPersonDto> people,
  required List<String> roles,
  required List<ShellSiteDto> sites,
  required Future<void> Function(ShellShareSubjectKind kind, String target)
  onShare,
  required Future<void> Function(String shareId) onUnshare,
}) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  backgroundColor: Palette.surface,
  builder: (_) => ShareFilterSheet(
    strings: strings,
    saved: saved,
    people: people,
    roles: roles,
    sites: sites,
    onShare: onShare,
    onUnshare: onUnshare,
  ),
);

/// Sharing one saved filter with a person, a role or a factory, and
/// taking a share back.
class ShareFilterSheet extends StatefulWidget {
  const ShareFilterSheet({
    super.key,
    required this.strings,
    required this.saved,
    required this.people,
    required this.roles,
    required this.sites,
    required this.onShare,
    required this.onUnshare,
  });

  final Strings strings;
  final ShellSavedFilterDto saved;
  final List<ShellPersonDto> people;
  final List<String> roles;
  final List<ShellSiteDto> sites;
  final Future<void> Function(ShellShareSubjectKind kind, String target)
  onShare;
  final Future<void> Function(String shareId) onUnshare;

  @override
  State<ShareFilterSheet> createState() => _ShareFilterSheetState();
}

class _ShareFilterSheetState extends State<ShareFilterSheet> {
  ShellShareSubjectKind _kind = ShellShareSubjectKind.user;
  String _target = '';

  @override
  Widget build(BuildContext context) {
    final t = widget.strings;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(Tk.s4),
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              ShareFilterIntro(strings: t),
              ShareKindPicker(
                strings: t,
                kind: _kind,
                onChanged: (kind) => setState(() {
                  _kind = kind;
                  _target = '';
                }),
              ),
              const SizedBox(height: Tk.s3),
              ShareTargetPicker(
                strings: t,
                kind: _kind,
                target: _target,
                people: widget.people,
                roles: widget.roles,
                sites: widget.sites,
                onChanged: (target) => setState(() => _target = target),
              ),
              const SizedBox(height: Tk.s4),
              ShareFilterActions(
                strings: t,
                canShare: _target.isNotEmpty,
                onShare: () async {
                  final navigator = Navigator.of(context);
                  await widget.onShare(_kind, _target);
                  if (mounted) navigator.pop();
                },
              ),
              const SizedBox(height: Tk.s4),
              ExistingSharesList(
                strings: t,
                shares: widget.saved.shares,
                onUnshare: (shareId) async {
                  final navigator = Navigator.of(context);
                  await widget.onUnshare(shareId);
                  if (mounted) navigator.pop();
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The sheet's title and its one-line hint.
class ShareFilterIntro extends StatelessWidget {
  const ShareFilterIntro({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        strings('documents.shareFilterTitle'),
        style: flowText(Tk.tLg, w: FontWeight.w600),
      ),
      const SizedBox(height: Tk.s2),
      Text(
        strings('documents.shareHint'),
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
      const SizedBox(height: Tk.s4),
    ],
  );
}
