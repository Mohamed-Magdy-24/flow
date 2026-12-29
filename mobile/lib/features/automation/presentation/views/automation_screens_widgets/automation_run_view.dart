import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/widgets/flow_actions.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_run_detail_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_fact_row.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_step_card.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_top_bar.dart';

/// One run in full: the verdict, the meta, the event and every step, with
/// the web's actions — cancel while it is live, replay a dead step.
class AutomationRunView extends StatelessWidget {
  const AutomationRunView({super.key});

  Future<void> _act(
    BuildContext context,
    Strings t,
    Future<void> Function() action,
    String successKey,
  ) async {
    try {
      await action();
      if (context.mounted) gToast(context, t(successKey));
    } catch (e) {
      if (context.mounted) gToast(context, failureText(t, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<RunDetailCubit>();
    return Scaffold(
      appBar: const AutomationTopBar(),
      body:
          BlocSelector<
            RunDetailCubit,
            ResourceState<RunDetailData>,
            AutomationRunDetailViewDto
          >(
            selector: (state) => AutomationRunDetailViewDto.fromState(
              state,
              strings: t,
              now: DateTime.now(),
            ),
            builder: (context, dto) => ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                const AutomationScreenHead(
                  titleKey: 'automationRunsDetailTitle',
                  subtitleKey: 'automationRunsSubtitle',
                ),
                if (dto.failureLabel case final String message)
                  AutomationMessageCard(message: message),
                if (dto.phase == AutomationPhase.loading)
                  FlowLoadingView(size: 64, inCard: true),
                if (dto.verdict case final String verdict) ...[
                  FlowCard(
                    child: Text(
                      verdict,
                      style: flowText(Tk.tSm, w: FontWeight.w600, height: 1.5),
                    ),
                  ),
                  const SizedBox(height: Tk.s3),
                  AutomationMetaCard(
                    title: t('automationRunsDetailTitle'),
                    facts: dto.facts,
                  ),
                  const SizedBox(height: Tk.s3),
                  if (dto.eventTitle case final String title)
                    AutomationEventCard(title: title, body: dto.eventBody!),
                  if (dto.canCancel)
                    AutomationRunCancelAction(
                      label: dto.cancelLabel,
                      busy: dto.cancelBusy,
                      onPressed: () => _act(
                        context,
                        t,
                        cubit.cancel,
                        'automationRunsCancelled',
                      ),
                    ),
                  const SizedBox(height: Tk.s3),
                  AutomationSteps(
                    steps: dto.steps,
                    onReplay: (stepId) => _act(
                      context,
                      t,
                      () => cubit.replay(stepId),
                      'automationRunsReplayed',
                    ),
                  ),
                ],
              ],
            ),
          ),
    );
  }
}

/// The cancel action for a run that is still going.
class AutomationRunCancelAction extends StatelessWidget {
  const AutomationRunCancelAction({
    super.key,
    required this.label,
    required this.busy,
    required this.onPressed,
  });

  final String label;
  final bool busy;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3),
    child: Align(
      alignment: AlignmentDirectional.centerStart,
      child: FilledButton(
        onPressed: busy ? null : onPressed,
        child: Text(label),
      ),
    ),
  );
}
