import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// The test route (#4/#16): sample values for the fields the
/// conditions read, then the walk, card by card, with its stop.
class CycleTestRoutePanel extends StatelessWidget {
  const CycleTestRoutePanel({
    super.key,
    required this.strings,
    required this.data,
    required this.board,
  });

  final Strings strings;
  final CycleBoardData data;
  final CycleBoardDto board;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<CycleBoardCubit>();
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s4),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              strings('canvas.testRun'),
              style: flowText(Tk.tMd, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s1),
            Text(
              strings('canvas.testRunHint'),
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
            for (final input in data.simInputs)
              CycleSimFieldRow(
                strings: strings,
                input: input,
                onChanged: (value) => cubit.setSimInput(input.field, value),
              ),
            const SizedBox(height: Tk.s3),
            Wrap(
              spacing: Tk.s3,
              children: [
                FilledButton.icon(
                  onPressed: cubit.runSimulation,
                  icon: const Icon(LucideIcons.play, size: 16),
                  label: Text(strings('canvas.testRunGo')),
                ),
                if (data.simResult != null)
                  OutlinedButton(
                    onPressed: cubit.clearSimulation,
                    child: Text(strings('canvas.testRunClear')),
                  ),
              ],
            ),
            if (data.simResult != null)
              CycleSimResultView(
                strings: strings,
                board: board,
                result: data.simResult!,
              ),
          ],
        ),
      ),
    );
  }
}

/// One sample value: a condition field, or a subflow's outcome.
class CycleSimFieldRow extends StatelessWidget {
  const CycleSimFieldRow({
    super.key,
    required this.strings,
    required this.input,
    required this.onChanged,
  });

  final Strings strings;
  final CycleSimInputDto input;
  final ValueChanged<String> onChanged;

  String get _label {
    if (input.isSubflow) {
      final code = input.subflowCode;
      return code.isEmpty
          ? strings('canvas.subflowType')
          : '${strings('canvas.subflowType')} · ${Strings.ltr(code)}';
    }
    final translated = strings('canvas.field.${input.field}');
    return translated == 'canvas.field.${input.field}'
        ? input.field
        : translated;
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3),
    child: TextFormField(
      key: ValueKey(input.field),
      initialValue: input.value,
      decoration: InputDecoration(labelText: _label),
      onChanged: onChanged,
    ),
  );
}

/// The walk: numbered cards in visit order, the side each took, and
/// why it stopped.
class CycleSimResultView extends StatelessWidget {
  const CycleSimResultView({
    super.key,
    required this.strings,
    required this.board,
    required this.result,
  });

  final Strings strings;
  final CycleBoardDto board;
  final CycleSimResultDto result;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < result.steps.length; i++)
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Text(
              '${Strings.ltr('${i + 1}')} · ${_stepLabel(result.steps[i])}',
              style: flowText(Tk.tSm, height: 1.4),
            ),
          ),
        const SizedBox(height: Tk.s2),
        Text(
          strings(result.stopKey).replaceAll(
            '{side}',
            result.missingSide == null
                ? ''
                : strings('canvas.side.${result.missingSide}'),
          ),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.4),
        ),
      ],
    ),
  );

  String _stepLabel(CycleSimStepDto step) {
    final node = board.nodeById(step.nodeId);
    final label = node == null ? step.nodeId : board.labelOf(node, strings);
    if (step.side == null) return label;
    return '$label · ${strings('canvas.side.${step.side}')}';
  }
}
