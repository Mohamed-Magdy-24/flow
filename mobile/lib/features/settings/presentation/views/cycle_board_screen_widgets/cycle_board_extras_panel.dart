import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_canvas_extras_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_test_route_panel.dart';

/// The web canvas extras under the editing bar: the live check (#3),
/// always on so a broken route is named before Save, and the test
/// route (#4) walking the unsaved board with sample values.
class CycleBoardExtrasPanel extends StatelessWidget {
  const CycleBoardExtrasPanel({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<CycleBoardCubit, ResourceState<CycleBoardData>, int>(
        selector: (state) =>
            state is ResourceLoaded<CycleBoardData> ? state.data.revision : -1,
        builder: (context, revision) {
          final state = context.read<CycleBoardCubit>().state;
          final data = state is ResourceLoaded<CycleBoardData>
              ? state.data
              : null;
          final board = data?.board;
          if (data == null || board == null || board.nodes.isEmpty) {
            return const SizedBox.shrink();
          }
          return Column(
            children: [
              CycleLiveValidationPanel(strings: strings, board: board),
              CycleTestRoutePanel(strings: strings, data: data, board: board),
            ],
          );
        },
      );
}

/// Live validation (#3): every route problem, naming its card; the
/// card itself is bordered red (error) or amber (warning) below.
class CycleLiveValidationPanel extends StatelessWidget {
  const CycleLiveValidationPanel({
    super.key,
    required this.strings,
    required this.board,
  });

  final Strings strings;
  final CycleBoardDto board;

  @override
  Widget build(BuildContext context) {
    final issues = cycleLiveIssues(board);
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s4),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  issues.isEmpty
                      ? LucideIcons.circleCheck
                      : LucideIcons.triangleAlert,
                  size: 16,
                  color: issues.isEmpty ? Palette.success : Palette.warning,
                ),
                const SizedBox(width: Tk.s2),
                Text(
                  strings(
                    issues.isEmpty
                        ? 'canvas.validation.ok'
                        : 'canvas.validation.title',
                  ),
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ],
            ),
            for (final issue in issues)
              Padding(
                padding: const EdgeInsets.only(top: Tk.s1),
                child: Text(
                  strings(issue.messageKey).replaceAll(
                    '{label}',
                    board.nodeById(issue.nodeId) == null
                        ? ''
                        : board.labelOf(board.nodeById(issue.nodeId)!, strings),
                  ),
                  style: flowText(
                    Tk.tSm,
                    color: issue.isWarning ? Palette.muted : Palette.danger,
                    height: 1.4,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
