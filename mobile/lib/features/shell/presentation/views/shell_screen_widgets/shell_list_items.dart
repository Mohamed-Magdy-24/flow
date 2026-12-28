import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/messages/presentation/views/messages_screens.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:flow_mobile/features/shell/presentation/widgets/shell_widgets_widgets/doc_card.dart';
import 'package:flow_mobile/features/shell/presentation/widgets/shell_widgets_widgets/note_card.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The loading face of a shell list.
class ShellListLoading extends StatelessWidget {
  const ShellListLoading({super.key});

  @override
  Widget build(BuildContext context) => ListView(
    padding: EdgeInsets.all(FlowResponsive.of(context).pagePad),
    children: const [
      Padding(
        padding: EdgeInsets.only(bottom: Tk.s3),
        child: FlowCard(child: FlowLoadingView(size: 64)),
      ),
    ],
  );
}

/// The failed face of a shell list, with its way back.
class ShellListFailed extends StatelessWidget {
  const ShellListFailed({
    super.key,
    required this.strings,
    required this.message,
  });

  final Strings strings;
  final String message;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ShellCubit>();
    return Padding(
      padding: EdgeInsets.all(FlowResponsive.of(context).pagePad),
      child: FlowFailed(
        message: message,
        onRetry: cubit.reload,
        retryLabel: strings('retry'),
      ),
    );
  }
}

/// One row of a shell list: a conversation, a notification or a
/// document, by the list it sits in.
class ShellListRow extends StatelessWidget {
  const ShellListRow({
    super.key,
    required this.strings,
    required this.view,
    required this.row,
    required this.onOpenDoc,
    required this.onOpenNote,
    required this.onOpenConversation,
  });

  final Strings strings;
  final ShellView view;
  final ShellListItemDto row;
  final void Function(String id) onOpenDoc;
  final void Function(ShellNotificationDto note) onOpenNote;
  final void Function(ShellConversationDto conversation) onOpenConversation;

  @override
  Widget build(BuildContext context) => switch (view) {
    ShellView.messages => ShellConversationRow(
      row: row,
      strings: strings,
      onOpen: onOpenConversation,
    ),
    ShellView.notifications => ShellNotificationRow(
      row: row,
      strings: strings,
      onOpen: onOpenNote,
    ),
    _ => ShellDocumentRow(row: row, strings: strings, onOpen: onOpenDoc),
  };
}

/// One conversation row. A row without an id to open is left out
/// instead of crashing the list.
class ShellConversationRow extends StatelessWidget {
  const ShellConversationRow({
    super.key,
    required this.row,
    required this.strings,
    required this.onOpen,
  });

  final ShellListItemDto row;
  final Strings strings;
  final void Function(ShellConversationDto conversation) onOpen;

  @override
  Widget build(BuildContext context) {
    final conversation = row.conversation;
    if (conversation == null) return const SizedBox.shrink();
    return ShellRowFrame(
      child: ConversationCard(
        conv: conversation.conversation,
        t: strings,
        onTap: () => onOpen(conversation),
      ),
    );
  }
}

/// One notification row.
class ShellNotificationRow extends StatelessWidget {
  const ShellNotificationRow({
    super.key,
    required this.row,
    required this.strings,
    required this.onOpen,
  });

  final ShellListItemDto row;
  final Strings strings;
  final void Function(ShellNotificationDto note) onOpen;

  @override
  Widget build(BuildContext context) {
    final note = row.notification;
    if (note == null) return const SizedBox.shrink();
    return ShellRowFrame(
      child: NoteCard(
        note: note,
        strings: strings,
        onTap: () => onOpen(note),
        onAct: (action, {comment}) => context
            .read<ShellCubit>()
            .actOnNotification(note, action, comment: comment),
      ),
    );
  }
}

/// One document row. A row without an id to open or a status to badge
/// is left out instead of crashing the list.
class ShellDocumentRow extends StatelessWidget {
  const ShellDocumentRow({
    super.key,
    required this.row,
    required this.strings,
    required this.onOpen,
  });

  final ShellListItemDto row;
  final Strings strings;
  final void Function(String id) onOpen;

  @override
  Widget build(BuildContext context) {
    final doc = row.document;
    if (doc == null) return const SizedBox.shrink();
    return ShellRowFrame(
      child: DocCard(doc: doc, strings: strings, onTap: () => onOpen(doc.id)),
    );
  }
}

/// The entrance and spacing every shell list row carries.
class ShellRowFrame extends StatelessWidget {
  const ShellRowFrame({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => PageIn(
    child: Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: child,
    ),
  );
}
