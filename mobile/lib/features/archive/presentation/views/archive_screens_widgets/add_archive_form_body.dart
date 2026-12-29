import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_sheet_fields.dart';
import 'package:material_ui/material_ui.dart';

/// The new-record fields.
class AddArchiveFormBody extends StatelessWidget {
  const AddArchiveFormBody({
    super.key,
    required this.strings,
    required this.sites,
    required this.siteId,
    required this.date,
    required this.typeController,
    required this.titleController,
    required this.referenceController,
    required this.notesController,
    required this.canSave,
    required this.onSiteChanged,
    required this.onDatePicked,
    required this.onChanged,
    required this.onCancel,
    required this.onSave,
  });

  final Strings strings;
  final List<ArchiveSiteDto> sites;
  final String? siteId;
  final DateTime? date;
  final TextEditingController typeController;
  final TextEditingController titleController;
  final TextEditingController referenceController;
  final TextEditingController notesController;
  final bool canSave;
  final ValueChanged<String?> onSiteChanged;
  final void Function(DateTime date) onDatePicked;
  final VoidCallback onChanged;
  final VoidCallback onCancel;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Tk.s4,
        Tk.s4,
        Tk.s4,
        MediaQuery.of(context).viewInsets.bottom + Tk.s4,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              t('archive.addTitle'),
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s3),
            ArchiveSheetSitePicker(
              strings: t,
              sites: sites,
              siteId: siteId,
              onChanged: onSiteChanged,
            ),
            ArchiveSheetTextFields(
              strings: t,
              type: typeController,
              title: titleController,
              reference: referenceController,
              notes: notesController,
              onChanged: onChanged,
              dateButton: ArchiveSheetDateButton(
                strings: t,
                date: date,
                onPicked: onDatePicked,
              ),
            ),
            const SizedBox(height: Tk.s4),
            ArchiveSheetButtons(
              strings: t,
              actionLabel: t('archive.add'),
              onCancel: onCancel,
              onAction: canSave ? onSave : null,
            ),
          ],
        ),
      ),
    );
  }
}

/// The typed text of the add-archive sheet: type, title, reference and notes.
class ArchiveSheetTextFields extends StatelessWidget {
  const ArchiveSheetTextFields({
    super.key,
    required this.strings,
    required this.type,
    required this.title,
    required this.reference,
    required this.notes,
    required this.onChanged,
    required this.dateButton,
  });

  final Strings strings;
  final Widget dateButton;
  final TextEditingController type;
  final TextEditingController title;
  final TextEditingController reference;
  final TextEditingController notes;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      FlowField(
        label: strings('type'),
        required: true,
        controller: type,
        onChanged: (_) => onChanged(),
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('archive.fieldTitle'),
        required: true,
        controller: title,
        rtlAware: true,
        onChanged: (_) => onChanged(),
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('archive.reference'),
        optional: true,
        controller: reference,
        onChanged: (_) => onChanged(),
      ),
      const SizedBox(height: Tk.s3),
      dateButton,
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('archive.notes'),
        optional: true,
        controller: notes,
        rtlAware: true,
      ),
    ],
  );
}
