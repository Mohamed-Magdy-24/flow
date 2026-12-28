import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_canvas_extras_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_board_actions.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_board_extras_panel.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_board_save_bar.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_node_editor_sheet.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_stage_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/cycle_health_panel.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/cycle_versions_panel.dart';

/// The board as a list: title, the note, the editing bar, version
/// history, then every stage in order with its editor, and the
/// trigger/action cards behind them. Until the board loads the
/// loading card stands, and a failed load reads as the common error.
class CycleBoardBody extends StatelessWidget {
  const CycleBoardBody({super.key, required this.strings, required this.title});

  final Strings strings;
  final String title;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<CycleBoardCubit, ResourceState<CycleBoardData>, int>(
        selector: (state) => switch (state) {
          ResourceLoaded<CycleBoardData>(:final data) => data.revision,
          ResourceFailed<CycleBoardData>() => -2,
          _ => -1,
        },
        builder: (context, revision) {
          final state = context.read<CycleBoardCubit>().state;
          if (state is ResourceFailed<CycleBoardData>) {
            return ListView(
              padding: const EdgeInsets.all(Tk.s4),
              children: [
                FlowCard(
                  child: Text(
                    strings('common.error'),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              ],
            );
          }
          if (state is! ResourceLoaded<CycleBoardData>) {
            return ListView(
              padding: const EdgeInsets.all(Tk.s4),
              children: const [FlowLoadingView(size: 64, inCard: true)],
            );
          }
          return CycleBoardStages(
            strings: strings,
            title: title,
            data: state.data,
          );
        },
      );
}

class CycleBoardStages extends StatelessWidget {
  const CycleBoardStages({
    super.key,
    required this.strings,
    required this.title,
    required this.data,
  });

  final Strings strings;
  final String title;
  final CycleBoardData data;

  @override
  Widget build(BuildContext context) {
    final board = data.board;
    final issues = board == null
        ? const <CycleEditorIssue>[]
        : cycleLiveIssues(board);
    return ListView(
      padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
      children: [
        PageIn(
          child: Text(
            title,
            style: flowText(
              Tk.tDisplay,
              w: FontWeight.w600,
              height: 1.15,
              letter: -0.68,
            ),
          ),
        ),
        const SizedBox(height: Tk.s2),
        PageIn(
          child: Text(
            strings('cycleBoardNote'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
        ),
        const SizedBox(height: Tk.s4),
        if (board == null)
          PageIn(
            child: FlowCard(
              child: Text(
                strings('canvas.noCycle'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
          )
        else ...[
          CycleBoardSaveBar(strings: strings, data: data),
          CycleBoardExtrasPanel(strings: strings),
          CycleBoardActions(
            strings: strings,
            board: board,
            dirty: data.dirty,
            catalogueRoles: data.options.roles,
            onReload: context.read<CycleBoardCubit>().reload,
          ),
          if (board.hasVersions) ...[
            CycleHealthPanel(
              admin: context.read<AdminRepository>(),
              cycleId: board.id,
              strings: strings,
            ),
            CycleVersionsPanel(
              admin: context.read<AdminRepository>(),
              cycleId: board.id,
              strings: strings,
              onChanged: context.read<CycleBoardCubit>().reload,
            ),
          ],
          CycleBoardStageList(
            strings: strings,
            data: data,
            board: board,
            issues: issues,
          ),
        ],
      ],
    );
  }
}

/// Every stage and wiring card in order, flagged by the live check.
class CycleBoardStageList extends StatelessWidget {
  const CycleBoardStageList({
    super.key,
    required this.strings,
    required this.data,
    required this.board,
    required this.issues,
  });

  final Strings strings;
  final CycleBoardData data;
  final CycleBoardDto board;
  final List<CycleEditorIssue> issues;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      if (board.stages.isEmpty)
        PageIn(
          child: FlowCard(
            child: Text(
              strings('detail.timelineEmpty'),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          ),
        ),
      for (final stage in board.stages)
        CycleStageCard(
          strings: strings,
          stage: stage,
          issueIsError: cycleIssueSeverity(issues, stage.nodeId),
          workloadCount: data.options.workloadFor(
            ownerUserId: stage.ownerUserId,
            ownerName: stage.ownerName,
          ),
          onEdit: () => showCycleNodeEditor(context, stage.nodeId),
        ),
      for (final node in board.otherNodes)
        CycleOtherNodeCard(
          strings: strings,
          label: board.labelOf(node, strings),
          kind: node.kind,
          issueIsError: cycleIssueSeverity(issues, node.id),
          commentCount: node.comments.length,
          onEdit: () => showCycleNodeEditor(context, node.id),
        ),
    ],
  );
}
