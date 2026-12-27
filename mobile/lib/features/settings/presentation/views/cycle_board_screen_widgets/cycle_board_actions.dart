import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/di/service_locator.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// Copy cycle (#7) and autobuild (#2) from the phone. Copy duplicates the
/// cycle server-side. Autobuild regenerates the board from the approver
/// roles picked here (the current stages seed the list) plus an optional
/// over-threshold extra approver, then saves it through the same cycle
/// endpoint the web board uses — after a confirmation, because it replaces
/// the drawn board. Undo/redo (#5) belongs to the web canvas editor; this
/// board is read-and-act, not dragged.
class CycleBoardActions extends StatefulWidget {
  const CycleBoardActions({
    super.key,
    required this.strings,
    required this.board,
  });

  final Strings strings;
  final CycleBoardDto board;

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

  Future<void> _run(Future<void> Function() action, String doneKey) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(t(doneKey))));
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(t('extrasFailed'))));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _autobuild() async {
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
    if (confirmed != true) return;
    await _run(() async {
      final api = getIt<ApiClient>();
      final canvas = await api.postDto('/admin/cycles/autobuild', {
        'roles': _roles,
        'threshold': _threshold.text.trim().isEmpty
            ? null
            : num.tryParse(_threshold.text.trim()),
        'thresholdRole': _thresholdRole,
      });
      await api.put('/admin/cycles/${widget.board.id}', {
        'nodes': canvas.list('nodes').map((n) => n.toJson()).toList(),
        'edges': canvas.list('edges').map((e) => e.toJson()).toList(),
      });
    }, 'canvasAutobuildDone');
  }

  @override
  Widget build(BuildContext context) {
    if (widget.board.id.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s4),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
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
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _threshold,
                    keyboardType: TextInputType.number,
                    decoration: InputDecoration(
                      labelText: t('canvasAutobuildThreshold'),
                    ),
                  ),
                ),
                const SizedBox(width: Tk.s3),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _thresholdRole,
                    decoration: InputDecoration(
                      labelText: t('canvasAutobuildThresholdRole'),
                    ),
                    items: [
                      for (final role in _roles.toSet())
                        DropdownMenuItem(
                          value: role,
                          child: Text(t('roles.$role')),
                        ),
                    ],
                    onChanged: (value) =>
                        setState(() => _thresholdRole = value),
                  ),
                ),
              ],
            ),
            const SizedBox(height: Tk.s3),
            Wrap(
              spacing: Tk.s3,
              children: [
                FilledButton.icon(
                  onPressed: _busy || _roles.isEmpty ? null : _autobuild,
                  icon: const Icon(Icons.auto_fix_high, size: 16),
                  label: Text(t('canvasAutobuildBuild')),
                ),
                OutlinedButton.icon(
                  onPressed: _busy
                      ? null
                      : () => _run(
                          () => getIt<ApiClient>().post(
                            '/admin/cycles/${widget.board.id}/copy',
                            const {},
                          ),
                          'canvasCopyDone',
                        ),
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
