import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/di/service_locator.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_board_actions.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_stage_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/cycle_versions_panel.dart';

/// The board as a list: title, the read-only note, version history, then
/// every stage in order. Until a cycle is found the loading card stands,
/// and a failed load reads as the common error, as before.
class CycleBoardBody extends StatelessWidget {
  const CycleBoardBody({super.key, required this.strings, required this.title});

  final Strings strings;
  final String title;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        CycleBoardCubit,
        ResourceState<CycleBoardDto?>,
        ResourceState<CycleBoardDto?>
      >(
        selector: (state) => state,
        builder: (context, state) {
          if (state is ResourceFailed<CycleBoardDto?>) {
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
          final board = state is ResourceLoaded<CycleBoardDto?>
              ? state.data
              : null;
          if (board == null) {
            return ListView(
              padding: const EdgeInsets.all(Tk.s4),
              children: const [FlowLoadingView(size: 64, inCard: true)],
            );
          }
          return CycleBoardStages(strings: strings, title: title, board: board);
        },
      );
}

/// The loaded board: heading, note, versions, and the stage cards.
class CycleBoardStages extends StatelessWidget {
  const CycleBoardStages({
    super.key,
    required this.strings,
    required this.title,
    required this.board,
  });

  final Strings strings;
  final String title;
  final CycleBoardDto board;

  @override
  Widget build(BuildContext context) => ListView(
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
      CycleBoardActions(strings: strings, board: board),
      if (board.hasVersions)
        CycleVersionsPanel(api: getIt<ApiClient>(), cycleId: board.id),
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
        CycleStageCard(strings: strings, stage: stage),
    ],
  );
}
