import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_filter_fields.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_list_actions.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_list_header.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_screen.dart';
import 'package:material_ui/material_ui.dart';

/// The auto-archive rule dialog.
class ArchivePolicyDialog extends StatelessWidget {
  const ArchivePolicyDialog({
    super.key,
    required this.strings,
    required this.controller,
  });

  final Strings strings;
  final TextEditingController controller;

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(strings('archive.ruleTitle')),
    content: SingleChildScrollView(
      child: FlowField(
        label: strings('archive.ruleLabel'),
        required: true,
        controller: controller,
        hint: strings('archive.ruleHint'),
        keyboard: TextInputType.number,
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context, false),
        child: Text(strings('cancel')),
      ),
      FilledButton(
        onPressed: () => Navigator.pop(context, true),
        child: Text(strings('save')),
      ),
    ],
  );
}

/// The archive list itself: title, search, filters, actions, records.
class ArchiveListBody extends StatelessWidget {
  const ArchiveListBody({
    super.key,
    required this.strings,
    required this.screen,
    required this.state,
    required this.queryController,
    required this.typeController,
    required this.siteId,
    required this.dateFrom,
    required this.dateTo,
    required this.mine,
    required this.hasFiles,
    required this.sort,
    required this.filtersOpen,
    required this.onSearch,
    required this.onToggleFilters,
    required this.onPickDate,
    required this.onMineChanged,
    required this.onHasFilesChanged,
    required this.onSortChanged,
    required this.onSiteChanged,
    required this.onAdd,
    required this.onBulk,
    required this.onPolicy,
  });

  final Strings strings;
  final ArchiveScreen screen;
  final ResourceState<List<ArchiveRecordDto>> state;
  final TextEditingController queryController;
  final TextEditingController typeController;
  final String? siteId;
  final String? dateFrom;
  final String? dateTo;
  final bool mine;
  final bool? hasFiles;
  final String? sort;
  final bool filtersOpen;
  final VoidCallback onSearch;
  final VoidCallback onToggleFilters;
  final void Function(bool isFrom) onPickDate;
  final ValueChanged<bool> onMineChanged;
  final ValueChanged<bool?> onHasFilesChanged;
  final ValueChanged<String?> onSortChanged;
  final ValueChanged<String?> onSiteChanged;
  final VoidCallback onAdd;
  final VoidCallback onBulk;
  final VoidCallback onPolicy;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final items = switch (state) {
      ResourceLoaded<List<ArchiveRecordDto>>(:final data) => data,
      _ => const <ArchiveRecordDto>[],
    };
    return ListView(
      padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
      children: [
        ArchiveListHeader(
          strings: t,
          crossSearch: screen.crossSearch,
          queryController: queryController,
          onSearch: onSearch,
          onToggleFilters: onToggleFilters,
        ),
        if (filtersOpen)
          ArchiveFilterFields(
            strings: t,
            typeController: typeController,
            dateFrom: dateFrom,
            dateTo: dateTo,
            mine: mine,
            hasFiles: hasFiles,
            sort: sort,
            onSearch: onSearch,
            onPickDate: onPickDate,
            onMineChanged: onMineChanged,
            onHasFilesChanged: onHasFilesChanged,
            onSortChanged: onSortChanged,
          ),
        if (screen.sites.length > 1)
          ArchiveSitePicker(
            strings: t,
            sites: screen.sites,
            siteId: siteId,
            onChanged: onSiteChanged,
          ),
        const SizedBox(height: Tk.s4),
        ArchiveListActions(
          strings: t,
          canUpload: screen.canUpload,
          canManage: screen.canManage,
          onAdd: onAdd,
          onBulk: onBulk,
          onPolicy: onPolicy,
        ),
        ArchiveListResults(
          strings: t,
          state: state,
          items: items,
          queryEmpty: queryController.text.trim().isEmpty,
        ),
      ],
    );
  }
}
