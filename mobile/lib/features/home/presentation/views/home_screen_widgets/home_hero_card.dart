import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_dashboard_dto.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_kpi.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_this_month_headline.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_throughput_chart.dart';
import 'package:material_ui/material_ui.dart';

/// Throughput hero: this month's submitted count, the change against last
/// month, the pending/returned/approved numbers and the monthly line.
/// Pieces the dashboard did not supply are left out.
class HomeHeroCard extends StatelessWidget {
  const HomeHeroCard({
    super.key,
    required this.dashboard,
    required this.strings,
  });

  final HomeDashboardDto dashboard;
  final Strings strings;

  @override
  Widget build(BuildContext context) {
    final submittedLabel = dashboard.thisMonthSubmittedLabel;
    final deltaLabel = dashboard.deltaLabel;
    return PageIn(
      child: Container(
        padding: const EdgeInsets.all(Tk.s5),
        decoration: BoxDecoration(
          color: Palette.heroBg,
          border: Border.all(color: Palette.heroBorder),
          borderRadius: BorderRadius.circular(Tk.rLg),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              strings('home.throughput').toUpperCase(),
              style: flowText(
                Tk.t2xs,
                w: FontWeight.w700,
                color: Palette.heroMuted,
                letter: Tk.trackLabel,
              ),
            ),
            const SizedBox(height: Tk.s1),
            HomeThisMonthHeadline(
              submittedLabel: submittedLabel,
              submittedCount: dashboard.thisMonthSubmittedCount,
              deltaLabel: deltaLabel,
              strings: strings,
            ),
            const SizedBox(height: Tk.s4),
            HomeHeroKpis(dashboard: dashboard, strings: strings),
            if (dashboard.showChart) ...[
              const SizedBox(height: Tk.s4),
              HomeThroughputChart(
                submitted: dashboard.chartSubmitted,
                approved: dashboard.chartApproved,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// The three figures under the headline: pending now, returned rate and this
/// month's approvals.
class HomeHeroKpis extends StatelessWidget {
  const HomeHeroKpis({super.key, required this.dashboard, required this.strings});

  final HomeDashboardDto dashboard;
  final Strings strings;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      HomeKpi(
        dashboard.pendingNowLabel,
        strings('home.pendingNow'),
        count: dashboard.pendingNowCount,
      ),
      if (dashboard.returnedRateLabel != null)
        HomeKpi(dashboard.returnedRateLabel!, strings('home.returnedRate')),
      if (dashboard.thisMonthApprovedLabel != null)
        HomeKpi(
          dashboard.thisMonthApprovedLabel!,
          strings('home.approvedMonth'),
          count: dashboard.thisMonthApprovedCount,
        ),
    ],
  );
}
