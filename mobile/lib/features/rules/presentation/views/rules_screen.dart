import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/repositories/rules_repository.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rules_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/dtos/rule_wording_dto.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rule_draft_sheet.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_history_card.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_list_card.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_why_card.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_who_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Rules and permissions: every check in Flow reads a rule. Readers see
/// the catalog, the why and who answers and the change log; writers
/// also build rules, with widening writes held for a checker.
class RulesScreen extends StatelessWidget {
  const RulesScreen({super.key, this.canWrite = false, this.grantStepId});

  final bool canWrite;

  /// The stage whose grant opens prefilled in the builder, when the
  /// cycle board's holder link sent the manager here. Writers only,
  /// as the web page gates its stepId prefill.
  final String? grantStepId;

  @override
  Widget build(BuildContext context) {
    final strings = context.read<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => RulesCubit(
        context.read<RulesRepository>(),
        context.read<NoticeCubit>(),
        canWrite: canWrite,
        grantStepId: grantStepId,
      ),
      child: Scaffold(
        appBar: adminBar(strings, context),
        body: RulesBody(strings: strings),
      ),
    );
  }
}

class RulesBody extends StatelessWidget {
  const RulesBody({super.key, required this.strings});

  final Strings strings;

  void _openBuilder(
    BuildContext context,
    RulesData data,
    RuleDraft draft, {
    AccessRule? editing,
  }) {
    final cubit = context.read<RulesCubit>();
    final wording = RuleWordingDto(strings, data.reference);
    showRuleDraftSheet(
      context,
      strings: strings,
      draft: draft,
      reference: data.reference,
      actions: data.catalog.actions,
      onSave: cubit.save,
      onDelete: () async => editing != null && await cubit.remove(editing),
      deleteSentence: editing == null
          ? ''
          : '${Strings.ltr(editing.action)} · '
                '${wording.subject(editing.subject)} · '
                '${wording.resource(editing.resource)}',
    );
  }

  /// Arrival from the cycle board: open the stage grant prefilled in
  /// the builder, once, as the web page opens its stepId draft.
  void _onPendingGrant(BuildContext context, ResourceState<RulesData> state) {
    if (state case ResourceLoaded<RulesData>(:final data)) {
      final stepId = data.pendingGrantStepId;
      if (stepId == null) return;
      context.read<RulesCubit>().consumeGrant();
      _openBuilder(context, data, RuleDraft.stageGrant(stepId));
    }
  }

  @override
  Widget build(BuildContext context) =>
      BlocListener<RulesCubit, ResourceState<RulesData>>(
        listenWhen: (before, after) =>
            after is ResourceLoaded<RulesData> &&
            after.data.pendingGrantStepId != null,
        listener: _onPendingGrant,
        child:
            BlocSelector<
              RulesCubit,
              ResourceState<RulesData>,
              ResourceState<RulesData>
            >(
              selector: (state) => state,
              builder: (context, state) {
                final cubit = context.read<RulesCubit>();
                return switch (state) {
                  ResourceLoading() => const FlowLoadingView(),
                  ResourceFailed(:final failure) => FlowErrorView(
                    message: strings(failure.messageKey),
                    onRetry: cubit.reload,
                    retryLabel: strings('common.retry'),
                  ),
                  ResourceLoaded(:final data) => RulesPage(
                    strings: strings,
                    data: data,
                    cubit: cubit,
                    onNew: () => _openBuilder(
                      context,
                      data,
                      RuleDraft.fresh(
                        data.catalog.actions.isEmpty
                            ? ''
                            : data.catalog.actions.first.code,
                      ),
                    ),
                    onEdit: (rule) => _openBuilder(
                      context,
                      data,
                      RuleDraft.of(rule),
                      editing: rule,
                    ),
                  ),
                };
              },
            ),
      );
}

/// The page: title, then list, why, who and history cards in the web
/// screen's order.
class RulesPage extends StatelessWidget {
  const RulesPage({
    super.key,
    required this.strings,
    required this.data,
    required this.cubit,
    required this.onNew,
    required this.onEdit,
  });

  final Strings strings;
  final RulesData data;
  final RulesCubit cubit;
  final VoidCallback onNew;
  final ValueChanged<AccessRule> onEdit;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return ListView(
      padding: const EdgeInsets.all(Tk.s4),
      children: [
        Text(t('rules.title'), style: flowText(Tk.tLg, w: FontWeight.w600)),
        const SizedBox(height: Tk.s1),
        Text(t('rules.intro'), style: flowText(Tk.tSm, color: Palette.muted)),
        const SizedBox(height: Tk.s3),
        RulesListCard(
          strings: t,
          data: data,
          onFilter: cubit.setFilter,
          onToggleGenerated: cubit.toggleGenerated,
          onNew: onNew,
          onEdit: onEdit,
        ),
        const SizedBox(height: Tk.s3),
        RulesWhyCard(
          strings: t,
          data: data,
          onUser: cubit.setWhyUser,
          onPaper: cubit.setWhyPaper,
          onAction: cubit.setWhyAction,
          onAsk: cubit.askWhy,
        ),
        const SizedBox(height: Tk.s3),
        RulesWhoCard(strings: t, data: data, onUser: cubit.setWhoUser),
        const SizedBox(height: Tk.s3),
        RulesHistoryCard(strings: t, entries: data.history),
      ],
    );
  }
}
