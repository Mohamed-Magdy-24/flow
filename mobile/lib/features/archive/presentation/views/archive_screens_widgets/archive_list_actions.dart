import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:material_ui/material_ui.dart';

/// The location switcher above the archive list.
class ArchiveSitePicker extends StatelessWidget {
  const ArchiveSitePicker({
    super.key,
    required this.strings,
    required this.sites,
    required this.siteId,
    required this.onChanged,
  });

  final Strings strings;
  final List<ArchiveSiteDto> sites;
  final String? siteId;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s4),
    child: DropdownButton<String?>(
      isExpanded: true,
      value: siteId,
      hint: Text(strings('factory')),
      items: [
        DropdownMenuItem(value: null, child: Text(strings('allFactories'))),
        for (final site in sites)
          DropdownMenuItem(value: site.id, child: Text(site.label)),
      ],
      onChanged: onChanged,
    ),
  );
}

/// Add, bulk-import and the auto-archive rule, each with its capability.
class ArchiveListActions extends StatelessWidget {
  const ArchiveListActions({
    super.key,
    required this.strings,
    required this.canUpload,
    required this.canManage,
    required this.onAdd,
    required this.onBulk,
    required this.onPolicy,
  });

  final Strings strings;
  final bool canUpload;
  final bool canManage;
  final VoidCallback onAdd;
  final VoidCallback onBulk;
  final VoidCallback onPolicy;

  @override
  Widget build(BuildContext context) {
    if (!canUpload && !canManage) return const SizedBox.shrink();
    final t = strings;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s4),
      child: Wrap(
        spacing: Tk.s2,
        children: [
          if (canUpload)
            FilledButton(onPressed: onAdd, child: Text(t('archive.add'))),
          if (canUpload)
            OutlinedButton(onPressed: onBulk, child: Text(t('archive.bulk'))),
          if (canManage)
            OutlinedButton(
              onPressed: onPolicy,
              child: Text(t('archive.ruleButton')),
            ),
        ],
      ),
    );
  }
}
