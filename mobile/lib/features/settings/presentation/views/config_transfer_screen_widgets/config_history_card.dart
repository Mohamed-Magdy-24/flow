import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/config_transfer_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/config_transfer_view_dto.dart';

/// What the history card prints, picked out of the cubit state.
class ConfigHistoryViewDto {
  const ConfigHistoryViewDto({
    required this.phase,
    required this.failureLabel,
    required this.rows,
    required this.showAll,
    required this.hasMore,
    required this.total,
  });

  factory ConfigHistoryViewDto.fromState(
    ConfigTransferState state,
    Strings strings,
  ) => ConfigHistoryViewDto(
    phase: state.phase,
    failureLabel: state.failure == null
        ? null
        : failureText(strings, state.failure!),
    rows: [
      for (final row in state.visibleHistory)
        ConfigHistoryRowViewDto.fromRow(row, strings),
    ],
    showAll: state.showAll,
    hasMore: state.hasMoreHistory,
    total: state.history.length,
  );

  final ConfigHistoryPhase phase;
  final String? failureLabel;
  final List<ConfigHistoryRowViewDto> rows;
  final bool showAll;
  final bool hasMore;
  final int total;
}

/// One past transfer: kind and status, when and by whom, checksum.
class ConfigHistoryRow extends StatelessWidget {
  const ConfigHistoryRow({super.key, required this.row});

  final ConfigHistoryRowViewDto row;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: Tk.s2),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(row.title, style: flowText(Tk.tSm, w: FontWeight.w600)),
        Text(row.metaLabel, style: flowText(Tk.tXs, color: Palette.muted)),
        Text(
          row.checksumLabel,
          textDirection: TextDirection.ltr,
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
      ],
    ),
  );
}

/// Transfer history (#34): the latest few, then all on request, as
/// the web card pages them.
class ConfigHistoryCard extends StatelessWidget {
  const ConfigHistoryCard({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return BlocSelector<
      ConfigTransferCubit,
      ConfigTransferState,
      ConfigHistoryViewDto
    >(
      selector: (state) => ConfigHistoryViewDto.fromState(state, t),
      builder: (context, view) => FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              t('configTransfer.historyTitle'),
              style: flowText(Tk.tSm, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s2),
            if (view.phase == ConfigHistoryPhase.loading)
              FlowLoadingView(size: 48, inCard: true),
            if (view.failureLabel case final message?) ...[
              Text(message, style: flowText(Tk.tSm, color: Palette.muted)),
              TextButton(
                onPressed: () =>
                    context.read<ConfigTransferCubit>().loadHistory(),
                child: Text(t('retry')),
              ),
            ],
            if (view.phase == ConfigHistoryPhase.ready && view.rows.isEmpty)
              Text(
                t('configTransfer.historyEmpty'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            for (final row in view.rows) ConfigHistoryRow(row: row),
            if (view.hasMore)
              TextButton(
                onPressed: () =>
                    context.read<ConfigTransferCubit>().toggleShowAll(),
                child: Text(
                  view.showAll
                      ? t('configTransfer.showLess')
                      : t('configTransfer.showAll')
                            .replaceAll('{count}', '${view.total}'),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
