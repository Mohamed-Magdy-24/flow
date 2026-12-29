import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_record_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_modules_screen_widgets/navision_modules_failure_banner.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_modules_screen_widgets/navision_modules_intro.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_modules_screen_widgets/navision_record_card.dart';
import 'package:material_ui/material_ui.dart';

/// The Navision modules page: module, search and records.
class NavisionModulesBody extends StatelessWidget {
  const NavisionModulesBody({
    super.key,
    required this.strings,
    required this.modules,
    required this.selected,
    required this.records,
    required this.loaded,
    required this.writable,
    required this.failure,
    required this.onRetry,
    required this.queryController,
    required this.onModuleChanged,
    required this.onSearch,
    required this.onEdit,
    required this.onWrite,
  });

  final Strings strings;
  final List<NavisionModuleDto> modules;
  final NavisionModuleDto? selected;
  final List<NavisionRecordDto> records;
  final bool loaded;
  final bool writable;
  final Failure? failure;
  final VoidCallback onRetry;
  final TextEditingController queryController;
  final ValueChanged<NavisionModuleDto?> onModuleChanged;
  final VoidCallback onSearch;
  final void Function(String key, NavisionEditFieldsDto fields) onEdit;
  final void Function(NavisionWriteDto body) onWrite;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final failure = this.failure;
    return ListView(
      padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
      children: [
        NavisionModulesIntro(strings: t),
        if (modules.isEmpty)
          NavisionModulesEmptyFace(
            strings: t,
            loaded: loaded,
            failure: failure,
            onRetry: onRetry,
          )
        else ...[
          if (failure != null)
            NavisionModulesFailureBanner(
              strings: t,
              failure: failure,
              onRetry: onRetry,
            ),
          NavisionModulePicker(
            modules: modules,
            selected: selected,
            onChanged: onModuleChanged,
          ),
          FlowField(
            label: t('searchPlain'),
            controller: queryController,
            rtlAware: true,
            onSubmitted: (_) => onSearch(),
          ),
          if (writable)
            OutlinedButton(
              onPressed: () => onEdit(
                '',
                records.isEmpty
                    ? const NavisionEditFieldsDto.empty()
                    : records.first.blankFields,
              ),
              child: Text(t('archiveAdd')),
            ),
          const SizedBox(height: Tk.s3),
          for (final record in records)
            NavisionRecordCard(
              strings: t,
              record: record,
              writable: writable,
              onEdit: onEdit,
              onWrite: onWrite,
            ),
        ],
      ],
    );
  }
}

/// The Navision module picker.
class NavisionModulePicker extends StatelessWidget {
  const NavisionModulePicker({
    super.key,
    required this.modules,
    required this.selected,
    required this.onChanged,
  });

  final List<NavisionModuleDto> modules;
  final NavisionModuleDto? selected;
  final ValueChanged<NavisionModuleDto?> onChanged;

  @override
  Widget build(BuildContext context) => DropdownButton<NavisionModuleDto>(
    isExpanded: true,
    value: selected,
    items: [
      for (final module in modules)
        DropdownMenuItem(
          value: module,
          child: Text(module.label, overflow: TextOverflow.ellipsis),
        ),
    ],
    onChanged: onChanged,
  );
}

/// Editing one Navision record's fields, or a new one's.
class NavisionRecordEditorDialog extends StatelessWidget {
  const NavisionRecordEditorDialog({
    super.key,
    required this.strings,
    required this.recordKey,
    required this.controllers,
  });

  final Strings strings;
  final String recordKey;
  final List<({String name, TextEditingController controller})> controllers;

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(
      recordKey.isEmpty ? strings('archiveAdd') : Strings.ltr(recordKey),
    ),
    content: SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final field in controllers)
            FlowField(
              label: field.name,
              controller: field.controller,
              rtlAware: true,
            ),
        ],
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.of(context).pop(false),
        child: Text(strings('cancel')),
      ),
      TextButton(
        onPressed: () => Navigator.of(context).pop(true),
        child: Text(strings('save')),
      ),
    ],
  );
}
