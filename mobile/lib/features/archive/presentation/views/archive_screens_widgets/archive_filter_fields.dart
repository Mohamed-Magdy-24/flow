import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:material_ui/material_ui.dart';

/// The archive's folded-away filters: type, days, mine, files, sort.
class ArchiveFilterFields extends StatelessWidget {
  const ArchiveFilterFields({
    super.key,
    required this.strings,
    required this.typeController,
    required this.dateFrom,
    required this.dateTo,
    required this.mine,
    required this.hasFiles,
    required this.sort,
    required this.onSearch,
    required this.onPickDate,
    required this.onMineChanged,
    required this.onHasFilesChanged,
    required this.onSortChanged,
  });

  final Strings strings;
  final TextEditingController typeController;
  final String? dateFrom;
  final String? dateTo;
  final bool mine;
  final bool? hasFiles;
  final String? sort;
  final VoidCallback onSearch;
  final void Function(bool isFrom) onPickDate;
  final ValueChanged<bool> onMineChanged;
  final ValueChanged<bool?> onHasFilesChanged;
  final ValueChanged<String?> onSortChanged;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        FlowField(
          label: t('archive.navType'),
          controller: typeController,
          rtlAware: true,
          hint: t('archive.typePlaceholder'),
          onSubmitted: (_) => onSearch(),
        ),
        ArchiveDateFileChips(
          strings: t,
          dateFrom: dateFrom,
          dateTo: dateTo,
          mine: mine,
          hasFiles: hasFiles,
          onPickDate: onPickDate,
          onMineChanged: onMineChanged,
          onHasFilesChanged: onHasFilesChanged,
        ),
        DropdownButton<String?>(
          isExpanded: true,
          value: sort,
          hint: Text(t('archive.sort')),
          items: [
            for (final option in ArchiveSort.values)
              DropdownMenuItem(
                value: option.value,
                child: Text(t(option.labelKey)),
              ),
          ],
          onChanged: onSortChanged,
        ),
      ],
    );
  }
}

/// The day range and the mine/files chips.
class ArchiveDateFileChips extends StatelessWidget {
  const ArchiveDateFileChips({
    super.key,
    required this.strings,
    required this.dateFrom,
    required this.dateTo,
    required this.mine,
    required this.hasFiles,
    required this.onPickDate,
    required this.onMineChanged,
    required this.onHasFilesChanged,
  });

  final Strings strings;
  final String? dateFrom;
  final String? dateTo;
  final bool mine;
  final bool? hasFiles;
  final void Function(bool isFrom) onPickDate;
  final ValueChanged<bool> onMineChanged;
  final ValueChanged<bool?> onHasFilesChanged;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Wrap(
      spacing: Tk.s2,
      runSpacing: Tk.s2,
      children: [
        OutlinedButton(
          onPressed: () => onPickDate(true),
          child: Text(
            '${t('archive.dateFrom')}${dateFrom == null ? '' : ' $dateFrom'}',
          ),
        ),
        OutlinedButton(
          onPressed: () => onPickDate(false),
          child: Text(
            '${t('archive.dateTo')}${dateTo == null ? '' : ' $dateTo'}',
          ),
        ),
        FilterChip(
          label: Text(t('archive.mineOnly')),
          selected: mine,
          onSelected: onMineChanged,
        ),
        FilterChip(
          label: Text(t('archive.hasFiles')),
          selected: hasFiles == true,
          onSelected: (value) => onHasFilesChanged(value ? true : null),
        ),
        FilterChip(
          label: Text(t('archive.noFiles')),
          selected: hasFiles == false,
          onSelected: (value) => onHasFilesChanged(value ? false : null),
        ),
      ],
    );
  }
}
