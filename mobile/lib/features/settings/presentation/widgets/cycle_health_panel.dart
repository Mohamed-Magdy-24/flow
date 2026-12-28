import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_health_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';

/// Loads this cycle's health row once; accounts without dashboards get null
/// and simply see no panel.
class CycleHealthCubit extends Cubit<CycleHealthDto?> {
  CycleHealthCubit(this._admin, this._cycleId) : super(null) {
    _load();
  }

  final AdminRepository _admin;
  final String _cycleId;

  Future<void> _load() async {
    try {
      for (final item in await _admin.cycleHealth()) {
        if (item.workflowId == _cycleId) {
          if (!isClosed) emit(item);
          return;
        }
      }
    } catch (_) {
      // No dashboards access or no answer: no panel, never an invented score.
    }
  }
}

/// Per-cycle health (#46) on the cycle board: score, return rate, average
/// stage time and the blocking stage for this cycle, from real papers. A
/// cycle with no decided stage shows no score rather than an invented one.
class CycleHealthPanel extends StatelessWidget {
  const CycleHealthPanel({
    super.key,
    required this.admin,
    required this.cycleId,
    required this.strings,
  });

  final AdminRepository admin;
  final String cycleId;
  final Strings strings;

  List<String> _lines(CycleHealthDto row) {
    final score = row.score;
    final rate = row.returnRate;
    final avgHours = row.avgStageHours;
    return [
      score == null
          ? strings('cycleHealthNoScore')
          : strings('cycleHealthScore')
                .replaceAll('{score}', Strings.ltr('$score')),
      if (rate != null)
        strings('cycleHealthReturnRate')
            .replaceAll('{rate}', Strings.ltr('$rate')),
      if (avgHours != null)
        strings('cycleHealthAvgStage')
            .replaceAll('{hours}', Strings.ltr('$avgHours')),
      !row.hasBlockingStage
          ? strings('cycleHealthBlockingNone')
          : strings('cycleHealthBlocking')
                .replaceAll(
                  '{step}',
                  Strings.ltr('${row.blockingStepNo ?? '-'}'),
                )
                .replaceAll('{count}', Strings.ltr('${row.blockingPending}')),
    ];
  }

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => CycleHealthCubit(admin, cycleId),
    child: BlocSelector<CycleHealthCubit, CycleHealthDto?, CycleHealthDto?>(
      selector: (row) => row,
      builder: (context, row) {
        if (row == null) return const SizedBox.shrink();
        return Padding(
          padding: const EdgeInsets.only(bottom: Tk.s3),
          child: FlowCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  strings('cycleHealthTitle'),
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
                const SizedBox(height: Tk.s2),
                for (final line in _lines(row))
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      line,
                      style: flowText(
                        Tk.tSm,
                        color: Palette.muted,
                        height: 1.4,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    ),
  );
}
