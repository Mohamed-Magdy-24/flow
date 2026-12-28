import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/di/service_locator.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_chat_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_view_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_chat_composer.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_chat_message.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

/// The chat on one paper, as the web detail page's chat tab: the
/// messages, @mentions that notify, and a composer. Shown only when
/// the server's `actions.chat` allows it, exactly as on the web; a
/// different paper gets a fresh cubit and a fresh read.
class PaperChatPanel extends StatelessWidget {
  const PaperChatPanel({super.key, required this.documentId, required this.t});

  final String documentId;
  final Strings t;

  @override
  Widget build(BuildContext context) => BlocProvider(
    key: ValueKey(documentId),
    create: (_) => PaperChatCubit(
      getIt<PaperChatRepository>(),
      getIt<ProfileRepository>(),
      getIt<NoticeCubit>(),
      documentId: documentId,
    ),
    child: PaperChatBody(t: t),
  );
}

/// The chat card itself, once the state is display-ready.
class PaperChatBody extends StatelessWidget {
  const PaperChatBody({super.key, required this.t});

  final Strings t;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<PaperChatCubit>();
    return BlocSelector<PaperChatCubit, PaperChatState, PaperChatViewDto>(
      selector: (state) => PaperChatViewDto.fromState(state, strings: t),
      builder: (context, dto) => Padding(
        padding: const EdgeInsets.only(top: Tk.s4),
        child: FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              CardTitle(t('detailTabsChat'), icon: LucideIcons.messageSquare),
              PaperChatMessages(dto: dto, t: t, onRetry: cubit.refresh),
              const SizedBox(height: Tk.s3),
              PaperChatComposer(
                dto: dto,
                t: t,
                onDraftChanged: cubit.draftChanged,
                onSend: cubit.send,
                onPickMention: cubit.pickMention,
                onRemoveMention: cubit.removeMention,
                onMentionNext: cubit.moveMentionNext,
                onMentionPrevious: cubit.moveMentionPrevious,
                onMentionPickActive: cubit.pickActiveMention,
                onMentionDismiss: cubit.dismissMentions,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Loading, the failure, the empty note, or the bubbles oldest first.
class PaperChatMessages extends StatelessWidget {
  const PaperChatMessages({
    super.key,
    required this.dto,
    required this.t,
    required this.onRetry,
  });

  final PaperChatViewDto dto;
  final Strings t;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => switch (dto.phase) {
    PaperChatPhase.loading => const FlowLoadingView(size: 48),
    PaperChatPhase.failed => FlowErrorView(
      message: dto.failureMessage!,
      onRetry: onRetry,
      retryLabel: t('retry'),
    ),
    PaperChatPhase.empty => FlowEmptyView(message: t('chatEmpty')),
    PaperChatPhase.ready => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final bubble in dto.bubbles)
          PaperChatMessage(key: ValueKey(bubble.id), bubble: bubble),
      ],
    ),
  };
}
