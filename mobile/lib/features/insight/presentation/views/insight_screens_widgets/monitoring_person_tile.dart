import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';

/// One active person on the monitoring screen: who they are, then what
/// they raised, what waits on them and how fast they decide.
class MonitoringPersonTile extends StatelessWidget {
  const MonitoringPersonTile({super.key, required this.row});

  final MonitoringPersonRow row;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final department = t.isAr
        ? (row.departmentName.ar.isNotEmpty
              ? row.departmentName.ar
              : row.departmentName.fallbackAr)
        : (row.departmentName.en.isNotEmpty
              ? row.departmentName.en
              : row.departmentName.fallbackEn);
    final decision = row.avgDecisionHours == null
        ? t('monitoringNoDecision')
        : t('monitoringDecisionHours')
              .replaceAll('{value}', row.avgDecisionHours!.toStringAsFixed(1));
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Tk.s2),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  row.fullName,
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ),
              if (department.isNotEmpty)
                Text(department, style: flowText(Tk.tXs, color: Palette.muted)),
            ],
          ),
          const SizedBox(height: Tk.s1),
          Text(
            '${t('monitoringRaised')}: ${row.raised} · '
            '${t('monitoringWaiting')}: ${row.waitingOnThem} · '
            '${t('monitoringPaid')}: ${row.paid} · '
            '${t('monitoringPurchasing')}: ${row.purchasing} · '
            '${t('monitoringDecision')}: $decision',
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const Divider(height: Tk.s4),
        ],
      ),
    );
  }
}
