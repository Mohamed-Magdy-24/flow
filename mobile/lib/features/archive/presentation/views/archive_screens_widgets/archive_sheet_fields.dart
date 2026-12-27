import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:material_ui/material_ui.dart';

/// Calendar day picker shared by both archive sheets.
Future<DateTime?> pickArchiveDay(BuildContext context) => showDatePicker(
  context: context,
  initialDate: DateTime.now(),
  firstDate: DateTime(1900),
  lastDate: DateTime(2100),
);

/// The location picker of an archive sheet, when there is a choice.
class ArchiveSheetSitePicker extends StatelessWidget {
  const ArchiveSheetSitePicker({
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
  Widget build(BuildContext context) {
    if (sites.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        DropdownButton<String>(
          isExpanded: true,
          value: siteId,
          hint: Text(strings('factory')),
          items: [
            for (final site in sites)
              DropdownMenuItem(value: site.id, child: Text(site.label)),
          ],
          onChanged: onChanged,
        ),
        const SizedBox(height: Tk.s3),
      ],
    );
  }
}

/// The document-day button of an archive sheet.
class ArchiveSheetDateButton extends StatelessWidget {
  const ArchiveSheetDateButton({
    super.key,
    required this.strings,
    required this.date,
    required this.onPicked,
  });

  final Strings strings;
  final DateTime? date;
  final void Function(DateTime date) onPicked;

  @override
  Widget build(BuildContext context) => OutlinedButton(
    onPressed: () async {
      final picked = await pickArchiveDay(context);
      if (picked != null) onPicked(picked);
    },
    child: Text(
      '${strings('archive.docDate')}: '
      '${date == null ? '-' : formatDate(date!, isAr: strings.isAr)}',
    ),
  );
}

/// Cancel and the sheet's own action, at opposite ends.
class ArchiveSheetButtons extends StatelessWidget {
  const ArchiveSheetButtons({
    super.key,
    required this.strings,
    required this.actionLabel,
    required this.onCancel,
    required this.onAction,
  });

  final Strings strings;
  final String actionLabel;
  final VoidCallback onCancel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.spaceBetween,
    spacing: Tk.s2,
    runSpacing: Tk.s2,
    children: [
      TextButton(onPressed: onCancel, child: Text(strings('cancel'))),
      FilledButton(onPressed: onAction, child: Text(actionLabel)),
    ],
  );
}
