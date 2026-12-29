import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_list_items.dart';

/// One approval row with its tick box, so a bulk selection reads as one
/// paper per line.
class ShellListSelectableRow extends StatelessWidget {
  const ShellListSelectableRow({
    super.key,
    required this.strings,
    required this.view,
    required this.row,
    required this.picked,
    required this.onPicked,
    required this.onOpenDoc,
    required this.onOpenNote,
    required this.onOpenConversation,
  });

  final Strings strings;
  final ShellView view;
  final ShellListItemDto row;
  final bool picked;
  final ValueChanged<bool> onPicked;
  final void Function(String id) onOpenDoc;
  final void Function(ShellNotificationDto note) onOpenNote;
  final void Function(ShellConversationDto conversation) onOpenConversation;

  @override
  Widget build(BuildContext context) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Checkbox(value: picked, onChanged: (checked) => onPicked(checked ?? false)),
      Expanded(
        child: ShellListRow(
          strings: strings,
          view: view,
          row: row,
          onOpenDoc: onOpenDoc,
          onOpenNote: onOpenNote,
          onOpenConversation: onOpenConversation,
        ),
      ),
    ],
  );
}
