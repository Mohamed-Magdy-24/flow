import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';
import 'package:material_ui/material_ui.dart';

/// The saved filters under the sheet's fields, own and shared.
class SavedFiltersList extends StatelessWidget {
  const SavedFiltersList({
    super.key,
    required this.strings,
    required this.savedFilters,
    required this.onApply,
    required this.onRename,
    required this.onUpdate,
    required this.onShare,
    required this.onDelete,
  });

  final Strings strings;
  final List<ShellSavedFilterDto> savedFilters;
  final void Function(ShellSavedFilterDto saved) onApply;
  final void Function(ShellSavedFilterDto saved) onRename;
  final void Function(ShellSavedFilterDto saved) onUpdate;
  final void Function(ShellSavedFilterDto saved) onShare;
  final void Function(ShellSavedFilterDto saved) onDelete;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    mainAxisSize: MainAxisSize.min,
    children: [
      Text(
        strings('documents.savedFilters'),
        style: flowText(Tk.tMd, w: FontWeight.w600),
      ),
      const SizedBox(height: Tk.s2),
      if (savedFilters.isEmpty)
        Text(
          strings('documents.savedFiltersPlaceholder'),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      for (final saved in savedFilters)
        SavedFilterRow(
          strings: strings,
          saved: saved,
          onApply: () => onApply(saved),
          onRename: () => onRename(saved),
          onUpdate: () => onUpdate(saved),
          onShare: () => onShare(saved),
          onDelete: () => onDelete(saved),
        ),
    ],
  );
}

/// One saved filter: its name, the way to apply it, and - for its
/// owner - rename, edit, share and delete.
class SavedFilterRow extends StatelessWidget {
  const SavedFilterRow({
    super.key,
    required this.strings,
    required this.saved,
    required this.onApply,
    required this.onRename,
    required this.onUpdate,
    required this.onShare,
    required this.onDelete,
  });

  final Strings strings;
  final ShellSavedFilterDto saved;
  final VoidCallback onApply;
  final VoidCallback onRename;
  final VoidCallback onUpdate;
  final VoidCallback onShare;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s2),
    child: FlowCard(
      padding: const EdgeInsets.all(Tk.s3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  saved.label(strings),
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ),
              TextButton(
                onPressed: onApply,
                child: Text(strings('documents.apply')),
              ),
            ],
          ),
          if (saved.mine)
            Wrap(
              spacing: Tk.s2,
              children: [
                TextButton(
                  onPressed: onRename,
                  child: Text(strings('documents.renameFilter')),
                ),
                TextButton(
                  onPressed: onUpdate,
                  child: Text(strings('documents.editFilter')),
                ),
                TextButton(
                  onPressed: onShare,
                  child: Text(strings('documents.shareFilter')),
                ),
                TextButton(
                  onPressed: onDelete,
                  child: Text(strings('common.delete')),
                ),
              ],
            ),
        ],
      ),
    ),
  );
}
