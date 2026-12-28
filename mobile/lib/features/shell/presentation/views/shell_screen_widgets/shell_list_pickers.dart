import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The location switcher above a document list.
class ShellSitePicker extends StatelessWidget {
  const ShellSitePicker({
    super.key,
    required this.strings,
    required this.account,
    required this.activeSite,
  });

  final Strings strings;
  final ShellAccountDto account;
  final String? activeSite;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ShellCubit>();
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s4),
        child: DropdownButton<String?>(
          isExpanded: true,
          value: activeSite,
          hint: Text(strings('factory')),
          items: [
            DropdownMenuItem(value: null, child: Text(strings('allFactories'))),
            for (final site in account.sites)
              DropdownMenuItem(value: site.id, child: Text(site.shortLabel)),
          ],
          onChanged: (value) {
            cubit.activeSite = value;
            cubit.reload();
          },
        ),
      ),
    );
  }
}

/// The status and type pickers, side by side or stacked when narrow.
class ShellStatusTypePickers extends StatelessWidget {
  const ShellStatusTypePickers({
    super.key,
    required this.strings,
    required this.status,
    required this.type,
    required this.types,
  });

  final Strings strings;
  final String status;
  final String type;
  final List<ShellDocumentTypeDto> types;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ShellCubit>();
    final t = strings;
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s4),
        child: LayoutBuilder(
          builder: (context, box) {
            final statusPicker = FlowPicker(
              label: t('common.status'),
              placeholder: t('common.all'),
              value: status.isEmpty ? null : status,
              options: () => [
                FlowPickerOptionDto(value: '', label: t('common.all')),
                for (final status in shellDocumentStatuses)
                  FlowPickerOptionDto(value: status, label: t(status)),
              ],
              onChanged: (value) => cubit.filter(status: value),
            );
            final typePicker = FlowPicker(
              label: t('common.type'),
              placeholder: t('common.all'),
              value: type.isEmpty ? null : type,
              options: () => [
                FlowPickerOptionDto(value: '', label: t('common.all')),
                for (final dto in types)
                  FlowPickerOptionDto(value: dto.code, label: dto.label(t)),
              ],
              onChanged: (value) => cubit.filter(type: value),
            );
            if (box.maxWidth < 360) {
              return Column(
                children: [
                  statusPicker,
                  const SizedBox(height: Tk.s3),
                  typePicker,
                ],
              );
            }
            return Row(
              children: [
                Expanded(child: statusPicker),
                const SizedBox(width: Tk.s3),
                Expanded(child: typePicker),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// The sort picker above a document list.
class ShellSortPicker extends StatelessWidget {
  const ShellSortPicker({super.key, required this.strings, required this.sort});

  final Strings strings;
  final String sort;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ShellCubit>();
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s4),
        child: Row(
          children: [
            Expanded(
              child: FlowPicker(
                label: strings('documents.sortLabel'),
                placeholder: strings('documents.sortUpdated'),
                value: sort.isEmpty ? null : sort,
                options: () => [
                  for (final option in ShellDocumentSort.values)
                    FlowPickerOptionDto(
                      value: option.name,
                      label: strings(option.labelKey),
                    ),
                ],
                onChanged: (value) => cubit.filter(sort: value),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The way into the full filter sheet, and the way back out of it.
class ShellMoreFiltersRow extends StatelessWidget {
  const ShellMoreFiltersRow({
    super.key,
    required this.strings,
    required this.hasExtraFilters,
  });

  final Strings strings;
  final bool hasExtraFilters;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ShellCubit>();
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s4),
        child: Row(
          children: [
            OutlinedButton.icon(
              onPressed: () => documentFiltersSheet(context),
              icon: const Icon(LucideIcons.slidersHorizontal, size: 16),
              label: Text(strings('documents.moreFilters')),
            ),
            if (hasExtraFilters) ...[
              const SizedBox(width: Tk.s3),
              TextButton(
                onPressed: cubit.clearFilters,
                child: Text(strings('documents.clearFilters')),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
