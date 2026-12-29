import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_list_items.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_list_selectable_row.dart';

/// One list row: selectable while approvals are being picked, plain
/// otherwise.
class ShellListRowEntry extends StatelessWidget {
  const ShellListRowEntry({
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
  Widget build(BuildContext context) {
    if (view != ShellView.approvals) {
      return ShellListRow(
        strings: strings,
        view: view,
        row: row,
        onOpenDoc: onOpenDoc,
        onOpenNote: onOpenNote,
        onOpenConversation: onOpenConversation,
      );
    }
    return ShellListSelectableRow(
      strings: strings,
      view: view,
      row: row,
      picked: picked,
      onPicked: onPicked,
      onOpenDoc: onOpenDoc,
      onOpenNote: onOpenNote,
      onOpenConversation: onOpenConversation,
    );
  }
}
