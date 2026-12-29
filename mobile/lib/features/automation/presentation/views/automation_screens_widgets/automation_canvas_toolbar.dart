import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_editor_dto.dart';

/// The board's tools, as the web toolbar lays them out: add a card of
/// each kind, undo/redo, tidy, then save as draft and publish. A wire
/// being drawn says so here, with its cancel.
class AutomationCanvasToolbar extends StatelessWidget {
  const AutomationCanvasToolbar({
    super.key,
    required this.strings,
    required this.dto,
    required this.onAdd,
    required this.onUndo,
    required this.onRedo,
    required this.onTidy,
    required this.onSave,
    required this.onPublish,
    required this.onCancelConnect,
  });

  final Strings strings;
  final AutomationCanvasEditorDto dto;
  final ValueChanged<String> onAdd;
  final VoidCallback onUndo;
  final VoidCallback onRedo;
  final VoidCallback onTidy;
  final VoidCallback onSave;
  final VoidCallback onPublish;
  final VoidCallback onCancelConnect;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(
              t('canvasAdd'),
              style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.muted),
            ),
            for (final option in dto.addOptions)
              OutlinedButton.icon(
                onPressed: dto.busy ? null : () => onAdd(option.value),
                icon: const Icon(LucideIcons.plus, size: 14),
                label: Text(option.label),
              ),
          ],
        ),
        const SizedBox(height: Tk.s3),
        AutomationCanvasHistoryRow(
          strings: t,
          dto: dto,
          onUndo: onUndo,
          onRedo: onRedo,
          onTidy: onTidy,
        ),
        const SizedBox(height: Tk.s3),
        Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          children: [
            OutlinedButton(
              onPressed: dto.busy ? null : onSave,
              child: Text(t('automationCanvasSaveDraft')),
            ),
            FilledButton(
              onPressed: dto.busy ? null : onPublish,
              child: Text(t('automationCanvasPublish')),
            ),
          ],
        ),
        if (dto.pendingLabel case final String pending)
          AutomationCanvasPendingWire(
            strings: t,
            label: pending,
            onCancel: onCancelConnect,
          ),
      ],
    );
  }
}

/// A wire being drawn, said out loud with its cancel.
class AutomationCanvasPendingWire extends StatelessWidget {
  const AutomationCanvasPendingWire({
    super.key,
    required this.strings,
    required this.label,
    required this.onCancel,
  });

  final Strings strings;
  final String label;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3),
    child: Row(
      children: [
        Expanded(
          child: Text(
            label,
            style: flowText(Tk.tSm, color: Palette.accent, height: 1.4),
          ),
        ),
        TextButton(
          onPressed: onCancel,
          child: Text(strings('canvasCancelConnect')),
        ),
      ],
    ),
  );
}

/// Undo, redo and tidy, with the unsaved badge beside them.
class AutomationCanvasHistoryRow extends StatelessWidget {
  const AutomationCanvasHistoryRow({
    super.key,
    required this.strings,
    required this.dto,
    required this.onUndo,
    required this.onRedo,
    required this.onTidy,
  });

  final Strings strings;
  final AutomationCanvasEditorDto dto;
  final VoidCallback onUndo;
  final VoidCallback onRedo;
  final VoidCallback onTidy;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: Tk.s2,
    runSpacing: Tk.s2,
    crossAxisAlignment: WrapCrossAlignment.center,
    children: [
      OutlinedButton.icon(
        onPressed: dto.canUndo && !dto.busy ? onUndo : null,
        icon: const Icon(LucideIcons.undo2, size: 14),
        label: Text(strings('canvasUndo')),
      ),
      OutlinedButton.icon(
        onPressed: dto.canRedo && !dto.busy ? onRedo : null,
        icon: const Icon(LucideIcons.redo2, size: 14),
        label: Text(strings('canvasRedo')),
      ),
      OutlinedButton(
        onPressed: dto.busy ? null : onTidy,
        child: Text(strings('canvasTidy')),
      ),
      if (dto.dirty)
        FlowBadge(strings('automationCanvasUnsaved'), tone: Tone.warning),
    ],
  );
}
