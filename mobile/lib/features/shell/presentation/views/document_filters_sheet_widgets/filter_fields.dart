import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet_widgets/filter_controllers.dart';
import 'package:material_ui/material_ui.dart';

/// The creation-day and amount-range fields of the filter sheet.
class FilterRangeFields extends StatelessWidget {
  const FilterRangeFields({
    super.key,
    required this.strings,
    required this.controllers,
  });

  final Strings strings;
  final ShellFilterControllers controllers;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          children: [
            Expanded(
              child: FlowField(
                label: t('documents.createdFrom'),
                controller: controllers.createdFrom,
                hint: '2026-12-01',
              ),
            ),
            const SizedBox(width: Tk.s3),
            Expanded(
              child: FlowField(
                label: t('documents.createdTo'),
                controller: controllers.createdTo,
                hint: '2026-12-31',
              ),
            ),
          ],
        ),
        const SizedBox(height: Tk.s3),
        Row(
          children: [
            Expanded(
              child: FlowField(
                label: t('documents.amountMin'),
                controller: controllers.amountMin,
                keyboard: const TextInputType.numberWithOptions(decimal: true),
              ),
            ),
            const SizedBox(width: Tk.s3),
            Expanded(
              child: FlowField(
                label: t('documents.amountMax'),
                controller: controllers.amountMax,
                keyboard: const TextInputType.numberWithOptions(decimal: true),
              ),
            ),
            const SizedBox(width: Tk.s3),
            Expanded(
              child: FlowField(
                label: t('documents.currency'),
                controller: controllers.currency,
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// The creator, handler and factory pickers of the filter sheet.
class FilterPeoplePickers extends StatelessWidget {
  const FilterPeoplePickers({
    super.key,
    required this.strings,
    required this.people,
    required this.sites,
    required this.creatorId,
    required this.handlerId,
    required this.siteId,
    required this.onCreatorChanged,
    required this.onHandlerChanged,
    required this.onSiteChanged,
  });

  final Strings strings;
  final List<ShellPersonDto> people;
  final List<ShellSiteDto> sites;
  final String creatorId;
  final String handlerId;
  final String siteId;
  final ValueChanged<String> onCreatorChanged;
  final ValueChanged<String> onHandlerChanged;
  final ValueChanged<String> onSiteChanged;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final peopleOptions = [
      FlowPickerOptionDto(value: '', label: t('documents.anyPerson')),
      for (final person in people)
        FlowPickerOptionDto(value: person.id, label: person.fullName),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        FlowPicker(
          label: t('documents.creator'),
          placeholder: t('documents.anyPerson'),
          value: creatorId.isEmpty ? null : creatorId,
          options: () => peopleOptions,
          onChanged: onCreatorChanged,
        ),
        const SizedBox(height: Tk.s3),
        FlowPicker(
          label: t('documents.handler'),
          placeholder: t('documents.anyPerson'),
          value: handlerId.isEmpty ? null : handlerId,
          options: () => peopleOptions,
          onChanged: onHandlerChanged,
        ),
        const SizedBox(height: Tk.s3),
        FlowPicker(
          label: t('documents.factory'),
          placeholder: t('documents.allFactories'),
          value: siteId.isEmpty ? null : siteId,
          options: () => [
            FlowPickerOptionDto(value: '', label: t('documents.allFactories')),
            for (final site in sites)
              FlowPickerOptionDto(value: site.id, label: site.label(t)),
          ],
          onChanged: onSiteChanged,
        ),
      ],
    );
  }
}

/// Apply, clear, or save the sheet's filter set.
class FilterSheetActions extends StatelessWidget {
  const FilterSheetActions({
    super.key,
    required this.strings,
    required this.onApply,
    required this.onClear,
    required this.onSave,
  });

  final Strings strings;
  final VoidCallback onApply;
  final VoidCallback onClear;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      FilledButton(onPressed: onApply, child: Text(strings('documents.apply'))),
      const SizedBox(width: Tk.s3),
      TextButton(
        onPressed: onClear,
        child: Text(strings('documents.clearFilters')),
      ),
      const Spacer(),
      TextButton(
        onPressed: onSave,
        child: Text(strings('documents.saveFilter')),
      ),
    ],
  );
}
