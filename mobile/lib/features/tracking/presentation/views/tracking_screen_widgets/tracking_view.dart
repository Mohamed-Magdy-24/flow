import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/tracking/presentation/cubit/tracking_cubit.dart';
import 'package:flow_mobile/features/tracking/presentation/dtos/tracking_view_dto.dart';
import 'package:flow_mobile/features/tracking/presentation/views/tracking_screen_widgets/tracking_lists.dart';

/// Paper tracking: documents that stopped moving, and who holds how many.
/// The server scopes both lists to the factories this account may see.
class TrackingView extends StatelessWidget {
  const TrackingView({super.key, required this.onOpenDoc, required this.sites});

  final void Function(String id) onOpenDoc;
  final List<SiteDto> sites;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => FlowPop.safePop<Object?>(context),
        ),
      ),
      body: BlocSelector<TrackingCubit, TrackingState, TrackingViewDto>(
        selector: (state) => TrackingViewDto.fromState(
          state,
          sites: sites,
          strings: t,
          now: DateTime.now(),
        ),
        builder: (context, dto) => ListView(
          padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
          children: [
            TrackingIntro(strings: t),
            if (dto.showSitePicker) TrackingSitePicker(dto: dto),
            Text(
              t('tracking.stuckTitle'),
              style: flowText(Tk.tMd, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s3),
            Text(
              t('tracking.waitingAtLeast'),
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
            const SizedBox(height: Tk.s2),
            TrackingHourChips(choices: dto.hourChoices),
            const SizedBox(height: Tk.s3),
            TrackingStuckList(list: dto.stuck, onOpenDoc: onOpenDoc),
            const SizedBox(height: Tk.s5),
            Text(
              t('tracking.loadTitle'),
              style: flowText(Tk.tMd, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s3),
            TrackingWorkloadList(list: dto.workload, onOpenDoc: onOpenDoc),
          ],
        ),
      ),
    );
  }
}

/// The page title and its one-line explanation.
class TrackingIntro extends StatelessWidget {
  const TrackingIntro({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        strings('tracking.title'),
        style: flowText(
          Tk.tDisplay,
          w: FontWeight.w600,
          height: 1.15,
          letter: -0.68,
        ),
      ),
      const SizedBox(height: Tk.s2),
      Text(
        strings('tracking.subtitle'),
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
      const SizedBox(height: Tk.s5),
    ],
  );
}
