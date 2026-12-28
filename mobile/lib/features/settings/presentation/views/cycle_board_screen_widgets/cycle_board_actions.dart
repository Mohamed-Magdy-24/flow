import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_autobuild_threshold_row.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_template_gallery.dart';

/// Templates (#1), autobuild (#2) and copy cycle (#7) from the phone.
/// A template or autobuild lands its generated board unsaved for
/// review, as on the web — Save writes it, undo brings the old board
/// back. Copy duplicates the cycle server-side.
class CycleBoardActions extends StatefulWidget {
  const CycleBoardActions({
    super.key,
    required this.strings,
    required this.board,
    required this.dirty,
    required this.catalogueRoles,
    required this.onReload,
  });

  final Strings strings;
  final CycleBoardDto board;

  /// Unsaved edits are waiting: generating would replace the board
  /// under them, so it waits until they are saved or discarded.
  final bool dirty;
  final List<String> catalogueRoles;
  final Future<void> Function() onReload;

  @override
  State<CycleBoardActions> createState() => _CycleBoardActionsState();
}

class _CycleBoardActionsState extends State<CycleBoardActions> {
  bool _busy = false;
  final _threshold = TextEditingController();
  String? _thresholdRole;

  Strings get t => widget.strings;
  List<String> get _roles => [
    for (final stage in widget.board.stages)
      if (stage.ownerRole.isNotEmpty) stage.ownerRole,
  ];

  @override
  void dispose() {
    _threshold.dispose();
    super.dispose();
  }

  void _snack(String key) {
    if (mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(t(key))));
    }
  }

  Future<bool> _confirm() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(t('canvasAutobuild')),
        content: Text(t('canvasAutobuildConfirm')),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(t('cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(t('canvasAutobuildBuild')),
          ),
        ],
      ),
    );
    return confirmed == true;
  }

  Future<void> _generate({
    required List<String> roles,
    num? threshold,
    String? thresholdRole,
  }) async {
    if (_busy) return;
    final cubit = context.read<CycleBoardCubit>();
    if (!await _confirm()) return;
    setState(() => _busy = true);
    final done = await cubit.applyAutobuild(
      roles: roles,
      threshold: threshold,
      thresholdRole: thresholdRole,
    );
    if (mounted) setState(() => _busy = false);
    if (done) _snack('canvasAutobuildDone');
  }

  Future<void> _copy() async {
    if (_busy) return;
    setState(() => _busy = true);
    final done = await context.read<CycleBoardCubit>().copyCycle();
    if (done) await widget.onReload();
    if (mounted) setState(() => _busy = false);
    if (done) _snack('canvasCopyDone');
  }

  @override
  Widget build(BuildContext context) {
    if (widget.board.id.isEmpty) return const SizedBox.shrink();
    final canGenerate = !_busy && !widget.dirty;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s4),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CycleTemplateGallery(
              strings: t,
              catalogueRoles: widget.catalogueRoles,
              enabled: canGenerate,
              onPick: (template) => _generate(
                roles: template.roles,
                threshold: template.threshold,
                thresholdRole: template.thresholdRole,
              ),
            ),
            Text(
              t('canvasAutobuild'),
              style: flowText(Tk.tMd, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s1),
            Text(
              t('canvasAutobuildHint'),
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
            const SizedBox(height: Tk.s3),
            CycleAutobuildThresholdRow(
              strings: t,
              thresholdController: _threshold,
              roles: _roles,
              thresholdRole: _thresholdRole,
              onRole: (value) => setState(() => _thresholdRole = value),
            ),
            const SizedBox(height: Tk.s3),
            Wrap(
              spacing: Tk.s3,
              children: [
                FilledButton.icon(
                  onPressed: canGenerate && _roles.isNotEmpty
                      ? () => _generate(
                          roles: _roles,
                          threshold: num.tryParse(_threshold.text.trim()),
                          thresholdRole: _thresholdRole,
                        )
                      : null,
                  icon: const Icon(Icons.auto_fix_high, size: 16),
                  label: Text(t('canvasAutobuildBuild')),
                ),
                OutlinedButton.icon(
                  onPressed: _busy ? null : _copy,
                  icon: const Icon(Icons.copy, size: 16),
                  label: Text(t('canvasCopyCycle')),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
