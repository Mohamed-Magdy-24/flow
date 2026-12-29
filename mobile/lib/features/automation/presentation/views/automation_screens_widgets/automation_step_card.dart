import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_run_detail_dto.dart';

/// One step: what it sent, what a rule left out, and what came back.
class AutomationStepCard extends StatelessWidget {
  const AutomationStepCard({
    super.key,
    required this.step,
    required this.onReplay,
  });

  final AutomationStepDto step;
  final ValueChanged<String> onReplay;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  step.title,
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ),
              FlowBadge(step.statusLabel, tone: step.statusTone),
            ],
          ),
          const SizedBox(height: Tk.s2),
          Text(step.kindLine, style: flowText(Tk.tXs, color: Palette.muted)),
          if (step.whyLabel.isNotEmpty) ...[
            const SizedBox(height: Tk.s2),
            Text(
              step.whyLabel,
              style: flowText(Tk.tXs, color: Palette.danger, height: 1.4),
            ),
          ],
          const SizedBox(height: Tk.s3),
          AutomationStepDidLine(
            strings: t,
            label: step.didLabel,
            isCall: step.didIsCall,
          ),
          if (step.leftOutLabel.isNotEmpty)
            AutomationStepLeftOut(strings: t, label: step.leftOutLabel),
          const SizedBox(height: Tk.s3),
          Text(
            t('automationRunsColumnsBack'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s1),
          Text(
            step.backLabel,
            textDirection: TextDirection.ltr,
            style: flowMono(Tk.tXs, height: 1.45),
          ),
          if (step.canReplay)
            AutomationStepReplay(
              label: step.replayLabel,
              busy: step.replayBusy,
              onPressed: () => onReplay(step.stepId),
            ),
        ],
      ),
    );
  }
}

/// Every step of the run, or the sentence that says there were none.
class AutomationSteps extends StatelessWidget {
  const AutomationSteps({
    super.key,
    required this.steps,
    required this.onReplay,
  });

  final List<AutomationStepDto> steps;
  final ValueChanged<String> onReplay;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    if (steps.isEmpty) {
      return FlowCard(
        child: Text(
          t('automationRunsNoSteps'),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final step in steps) ...[
          AutomationStepCard(step: step, onReplay: onReplay),
          const SizedBox(height: Tk.s3),
        ],
      ],
    );
  }
}

/// The line that says what the step left out, and the hint that explains why.
class AutomationStepLeftOut extends StatelessWidget {
  const AutomationStepLeftOut({
    super.key,
    required this.strings,
    required this.label,
  });

  final Strings strings;
  final String label;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const SizedBox(height: Tk.s2),
      Text(
        label,
        textDirection: TextDirection.ltr,
        style: flowMono(Tk.tXs, color: Palette.warning, height: 1.45),
      ),
      const SizedBox(height: Tk.s1),
      Text(
        strings('automationRunsLeftOutHint'),
        style: flowText(Tk.tXs, color: Palette.muted, height: 1.4),
      ),
    ],
  );
}

/// The replay action for a dead or failed step.
class AutomationStepReplay extends StatelessWidget {
  const AutomationStepReplay({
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
    padding: const EdgeInsets.only(top: Tk.s2),
    child: Align(
      alignment: AlignmentDirectional.centerStart,
      child: OutlinedButton(
        onPressed: busy ? null : onPressed,
        child: Text(label),
      ),
    ),
  );
}

/// What the step actually did, in the mono face when it was a call.
class AutomationStepDidLine extends StatelessWidget {
  const AutomationStepDidLine({
    super.key,
    required this.strings,
    required this.label,
    required this.isCall,
  });

  final Strings strings;
  final String label;
  final bool isCall;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        strings('automationRunsColumnsSent'),
        style: flowText(Tk.tXs, color: Palette.muted),
      ),
      const SizedBox(height: Tk.s1),
      Text(
        label,
        textDirection: isCall ? TextDirection.ltr : null,
        style: isCall
            ? flowMono(Tk.tXs, height: 1.45)
            : flowText(Tk.tXs, height: 1.45),
      ),
    ],
  );
}
