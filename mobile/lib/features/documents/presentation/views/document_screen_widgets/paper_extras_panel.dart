import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/di/service_locator.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_extras_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_extras_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_extras_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_qr_code.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_recurring_picker.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/recurring_rules_list.dart';

/// Follow (#40), amount in words (#52), QR label (#53) and recurring
/// (#54) for one paper. The state lives in [PaperExtrasCubit]; a
/// different paper gets a fresh cubit and a fresh read.
class PaperExtrasPanel extends StatelessWidget {
  const PaperExtrasPanel({
    super.key,
    required this.documentId,
    required this.t,
  });

  final String documentId;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      key: ValueKey(documentId),
      create: (_) => PaperExtrasCubit(
        getIt<PaperExtrasRepository>(),
        getIt<NoticeCubit>(),
        documentId: documentId,
      ),
      child: PaperExtrasBody(t: t),
    );
  }
}

/// The extras card itself, once the read lands; nothing before that.
class PaperExtrasBody extends StatelessWidget {
  const PaperExtrasBody({super.key, required this.t});

  final Strings t;

  @override
  Widget build(BuildContext context) {
    return BlocSelector<PaperExtrasCubit, PaperExtrasState, PaperExtrasState>(
      selector: (state) => state,
      builder: (context, state) {
        final extras = state.extras;
        if (extras == null) return const SizedBox.shrink();
        final cubit = context.read<PaperExtrasCubit>();
        return FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              PaperFollowRow(extras: extras, busy: state.busy, t: t),
              if (extras.wordsFor(t.isAr) != null) ...[
                const SizedBox(height: Tk.s3),
                PaperAmountWords(words: extras.wordsFor(t.isAr)!, t: t),
              ],
              if (extras.qrModules.isNotEmpty) ...[
                const SizedBox(height: Tk.s3),
                PaperQrLabel(extras: extras, t: t),
              ],
              const SizedBox(height: Tk.s3),
              PaperRecurringPicker(t: t),
              RecurringRulesList(
                rules: state.rules,
                t: t,
                busy: state.busy,
                onToggle: cubit.toggleRule,
                onDelete: cubit.deleteRule,
              ),
            ],
          ),
        );
      },
    );
  }
}

/// The follow/unfollow button and how many people follow this paper.
class PaperFollowRow extends StatelessWidget {
  const PaperFollowRow({
    super.key,
    required this.extras,
    required this.busy,
    required this.t,
  });

  final PaperExtrasDto extras;
  final bool busy;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<PaperExtrasCubit>();
    return Row(
      children: [
        FilledButton.icon(
          onPressed: busy ? null : cubit.toggleFollow,
          icon: Icon(
            extras.following
                ? Icons.notifications_off_outlined
                : Icons.notifications_outlined,
            size: 16,
          ),
          label: Text(t(extras.following ? 'extrasUnfollow' : 'extrasFollow')),
        ),
        const SizedBox(width: Tk.s3),
        Text(
          t('extrasFollowers').replaceAll('{count}', '${extras.followerCount}'),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      ],
    );
  }
}

/// The amount spelled out in words, under its caption.
class PaperAmountWords extends StatelessWidget {
  const PaperAmountWords({super.key, required this.words, required this.t});

  final String words;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('extrasAmountWords'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        Text(words, style: flowText(Tk.tSm, height: 1.5)),
      ],
    );
  }
}
