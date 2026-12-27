import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_dashboard_dto.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// Where pending documents are waiting, stage by stage.
class HomeStageMixCard extends StatelessWidget {
  const HomeStageMixCard({
    super.key,
    required this.dashboard,
    required this.strings,
  });

  final HomeDashboardDto dashboard;
  final Strings strings;

  @override
  Widget build(BuildContext context) {
    final cleanRateLabel = dashboard.cleanRateLabel;
    return PageIn(
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CardTitle(strings('home.stageMix'), icon: LucideIcons.chartBar),
            Text(
              dashboard.stageMixSubtitle,
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
            const SizedBox(height: Tk.s3),
            if (dashboard.stages.isEmpty)
              Text(
                strings('home.noPending'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            for (final stage in dashboard.stages)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            stage.label,
                            style: flowText(Tk.tSm, color: Palette.muted),
                          ),
                        ),
                        Text(
                          stage.countLabel,
                          textDirection: TextDirection.ltr,
                          style: flowText(
                            Tk.tSm,
                            w: FontWeight.w700,
                            color: Palette.text,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(Tk.rXs),
                      child: LinearProgressIndicator(
                        value: stage.fraction,
                        minHeight: 4,
                        backgroundColor: Palette.surfaceMuted,
                        color: Palette.accent,
                      ),
                    ),
                  ],
                ),
              ),
            if (cleanRateLabel != null)
              Text(
                cleanRateLabel,
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
              ),
          ],
        ),
      ),
    );
  }
}
