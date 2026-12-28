import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_record_dto.dart';
import 'package:material_ui/material_ui.dart';

/// One Navision record: its key, its first fields, and - when NAV
/// allows writing - edit and delete.
class NavisionRecordCard extends StatelessWidget {
  const NavisionRecordCard({
    super.key,
    required this.strings,
    required this.record,
    required this.writable,
    required this.onEdit,
    required this.onWrite,
  });

  final Strings strings;
  final NavisionRecordDto record;
  final bool writable;
  final void Function(String key, NavisionEditFieldsDto fields) onEdit;
  final void Function(NavisionWriteDto body) onWrite;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          Strings.ltr(record.key),
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
        for (final field in record.printedFields)
          Text(
            field.line,
            style: flowText(Tk.tSm, color: Palette.muted),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
        if (writable)
          Row(
            children: [
              TextButton(
                onPressed: () => onEdit(record.key, record.editFields),
                child: Text(strings('commonEdit')),
              ),
              TextButton(
                onPressed: () => onWrite(NavisionWriteDto.delete(record.key)),
                child: Text(strings('delete')),
              ),
            ],
          ),
      ],
    ),
  );
}
