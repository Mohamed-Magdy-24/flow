import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/pending_changes/domain/repositories/pending_change_repository.dart';
import 'package:flow_mobile/features/pending_changes/presentation/cubit/pending_changes_cubit.dart';
import 'package:flow_mobile/features/pending_changes/presentation/widgets/pending_change_card.dart';
import 'package:flow_mobile/features/pending_changes/presentation/widgets/pending_decision_dialog.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// The checker inbox: privilege changes that widen access wait here for a
/// second person. The maker sees their own proposals and may withdraw them.
class PendingChangesScreen extends StatelessWidget {
  const PendingChangesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final strings = context.read<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => PendingChangesCubit(
        context.read<PendingChangeRepository>(),
        context.read<ProfileRepository>(),
        context.read<NoticeCubit>(),
      ),
      child: Scaffold(
        appBar: adminBar(strings, context),
        body: PendingChangesBody(strings: strings),
      ),
    );
  }
}

class PendingChangesBody extends StatelessWidget {
  const PendingChangesBody({super.key, required this.strings});

  final Strings strings;

  Future<void> _decide(
    BuildContext context,
    PendingChange change,
    PendingDecision decision,
  ) async {
    final cubit = context.read<PendingChangesCubit>();
    final note = await showPendingDecisionDialog(
      context,
      strings: strings,
      change: change,
      decision: decision,
    );
    if (note == null) return;
    await cubit.decide(change, decision, note: note);
  }

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        PendingChangesCubit,
        ResourceState<PendingChangesData>,
        ResourceState<PendingChangesData>
      >(
        selector: (state) => state,
        builder: (context, state) {
          final cubit = context.read<PendingChangesCubit>();
          return switch (state) {
            ResourceLoading() => const FlowLoadingView(),
            ResourceFailed(:final failure) => FlowErrorView(
              message: strings(failure.messageKey),
              onRetry: cubit.reload,
              retryLabel: strings('common.retry'),
            ),
            ResourceLoaded(:final data) => PendingChangesQueue(
              strings: strings,
              data: data,
              busy: cubit.isDeciding,
              onTab: cubit.showMine,
              onDecide: (change, decision) =>
                  _decide(context, change, decision),
            ),
          };
        },
      );
}

/// The queue itself: to-check / mine tabs over the proposal cards.
class PendingChangesQueue extends StatelessWidget {
  const PendingChangesQueue({
    super.key,
    required this.strings,
    required this.data,
    required this.busy,
    required this.onTab,
    required this.onDecide,
  });

  final Strings strings;
  final PendingChangesData data;
  final bool Function(String id) busy;
  final void Function(bool mine) onTab;
  final void Function(PendingChange, PendingDecision) onDecide;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return ListView(
      padding: const EdgeInsets.all(Tk.s4),
      children: [
        Text(
          t('pendingChanges.title'),
          style: flowText(Tk.tLg, w: FontWeight.w600),
        ),
        const SizedBox(height: Tk.s1),
        Text(
          t('pendingChanges.subtitle'),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s3),
        Row(
          children: [
            ChoiceChip(
              label: Text(
                '${t('pendingChanges.toCheck')}${data.mine ? '' : ' (${data.queue.pending})'}',
              ),
              selected: !data.mine,
              onSelected: (_) => onTab(false),
            ),
            const SizedBox(width: Tk.s2),
            ChoiceChip(
              label: Text(t('pendingChanges.mine')),
              selected: data.mine,
              onSelected: (_) => onTab(true),
            ),
          ],
        ),
        const SizedBox(height: Tk.s3),
        if (data.queue.items.isEmpty)
          FlowEmptyView(message: t('pendingChanges.empty'))
        else
          for (final change in data.queue.items) ...[
            PendingChangeCard(
              strings: t,
              change: change,
              mine: data.isMine(change),
              busy: busy(change.id),
              onDecide: onDecide,
            ),
            const SizedBox(height: Tk.s3),
          ],
      ],
    );
  }
}
