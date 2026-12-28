import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/tracking/domain/entities/tracking_rows.dart';
import 'package:flow_mobile/features/tracking/presentation/cubit/tracking_cubit.dart';
import 'package:flow_mobile/features/tracking/presentation/dtos/tracking_view_dto.dart';
import 'package:flow_mobile/features/tracking/presentation/views/tracking_screen_widgets/tracking_cards.dart';

/// The location picker, shown only when there is a choice to make.
class TrackingSitePicker extends StatelessWidget {
  const TrackingSitePicker({super.key, required this.dto});

  final TrackingViewDto dto;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s4),
      child: DropdownButton<String?>(
        isExpanded: true,
        value: dto.siteId,
        hint: Text(t('factory')),
        items: [
          DropdownMenuItem(value: null, child: Text(t('allFactories'))),
          for (final site in dto.sites)
            DropdownMenuItem(value: site.id, child: Text(site.label)),
        ],
        onChanged: context.read<TrackingCubit>().setSite,
      ),
    );
  }
}

/// The waiting-time choices above the stuck list.
class TrackingHourChips extends StatelessWidget {
  const TrackingHourChips({super.key, required this.choices});

  final List<TrackingHourChoiceDto> choices;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: Tk.s2,
    runSpacing: Tk.s2,
    children: [
      for (final choice in choices)
        ChoiceChip(
          label: Text(choice.label),
          selected: choice.selected,
          onSelected: (_) =>
              context.read<TrackingCubit>().setHours(choice.hours),
        ),
    ],
  );
}

/// The stuck list in whichever phase it is in.
class TrackingStuckPanel extends StatelessWidget {
  const TrackingStuckPanel({
    super.key,
    required this.list,
    required this.onOpenDoc,
  });

  final TrackingListDto<TrackingStuckDto, StuckPaperRow> list;
  final void Function(String id) onOpenDoc;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return switch (list.phase) {
      TrackingPhase.loading => const FlowCard(child: FlowLoadingView(size: 64)),
      TrackingPhase.failed => FlowCard(
        child: Text(
          list.failureLabel!,
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      ),
      TrackingPhase.ready =>
        list.showEmpty
            ? FlowEmpty(t('tracking.noneStuck'))
            : Column(
                children: [
                  for (final paper in list.rows)
                    Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s3),
                      child: TrackingStuckCard(
                        paper: paper,
                        onOpenDoc: onOpenDoc,
                      ),
                    ),
                ],
              ),
    };
  }
}

/// The workload list in whichever phase it is in.
class TrackingWorkloadPanel extends StatelessWidget {
  const TrackingWorkloadPanel({
    super.key,
    required this.list,
    required this.onOpenDoc,
  });

  final TrackingListDto<TrackingHolderDto, HolderWorkloadRow> list;
  final void Function(String id) onOpenDoc;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return switch (list.phase) {
      TrackingPhase.loading => const FlowCard(child: FlowLoadingView(size: 64)),
      TrackingPhase.failed => FlowCard(
        child: Text(
          list.failureLabel!,
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      ),
      TrackingPhase.ready =>
        list.showEmpty
            ? FlowEmpty(t('tracking.noneHeld'))
            : Column(
                children: [
                  for (final holder in list.rows)
                    Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s3),
                      child: TrackingHolderCard(
                        holder: holder,
                        onOpenDoc: onOpenDoc,
                      ),
                    ),
                ],
              ),
    };
  }
}
