import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/contacts_cubit.dart';
import 'package:flow_mobile/features/messages/presentation/views/messages_screens_widgets/contact_sheet.dart';

/// Picks someone from the people the server lets this account message,
/// then opens the conversation.
Future<void> startConversation(
  BuildContext context, {
  VoidCallback? onDone,
}) async {
  final t = context.read<LocaleCubit>().state;
  final notice = context.read<NoticeCubit>();
  final contacts = ContactsCubit(context.read<MessagingRepository>());
  try {
    final List<ContactDto> people;
    try {
      people = await contacts.load();
    } catch (e) {
      notice.fail(e);
      return;
    }
    if (!context.mounted) return;
    final picked = await showModalBottomSheet<ContactDto>(
      context: context,
      backgroundColor: Palette.surface,
      isScrollControlled: true,
      builder: (_) => ContactSheet(contacts: people, t: t),
    );
    if (picked == null || !context.mounted) return;
    try {
      final id = await contacts.open(picked.id);
      if (!context.mounted) return;
      await context.pushNamed(
        FlowRoute.thread.name,
        pathParameters: {'id': id},
      );
      onDone?.call();
    } catch (e) {
      notice.fail(e);
    }
  } finally {
    await contacts.close();
  }
}
