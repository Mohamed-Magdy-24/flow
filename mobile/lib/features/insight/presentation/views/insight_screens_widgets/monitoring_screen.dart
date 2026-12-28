import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/insight_phase.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/insight_top_bar.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/monitoring_person_tile.dart';

/// Per-person monitoring on the phone (#34): what each person raised and
/// what waits on them, for the finance-team capability. Read-only, like
/// the other insight screens; the year moves with the arrows.
class MonitoringScreen extends StatelessWidget {
  const MonitoringScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) =>
        MonitoringCubit(context.read<InsightRepository>(), DateTime.now().year),
    child: const MonitoringView(),
  );
}

class MonitoringView extends StatelessWidget {
  const MonitoringView({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: const InsightTopBar(),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
        children: [
          const InsightScreenHead(
            titleKey: 'monitoringTitle',
            subtitleKey: 'monitoringSubtitle',
            readOnlyKey: 'monitoringOnlyActive',
          ),
          MonitoringYearStepper(strings: t),
          MonitoringStatusMessage(strings: t),
          const MonitoringPeopleCard(),
        ],
      ),
    );
  }
}

/// The year being shown, with the arrows that move it. The year lives on
/// the cubit and only changes alongside a reload, so selecting it off the
/// resource state keeps the label in step with the rows below.
class MonitoringYearStepper extends StatelessWidget {
  const MonitoringYearStepper({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        MonitoringCubit,
        ResourceState<List<MonitoringPersonRow>>,
        int
      >(
        selector: (_) => context.read<MonitoringCubit>().year,
        builder: (context, year) => Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            IconButton(
              icon: const Icon(Icons.chevron_left),
              tooltip: strings('monitoringPreviousYear'),
              onPressed: () => context.read<MonitoringCubit>().moveYear(-1),
            ),
            Text('$year', style: flowText(Tk.tMd, w: FontWeight.w600)),
            IconButton(
              icon: const Icon(Icons.chevron_right),
              tooltip: strings('monitoringNextYear'),
              onPressed: () => context.read<MonitoringCubit>().moveYear(1),
            ),
          ],
        ),
      );
}

/// The failure, loading or empty sentence for the year, whichever the
/// resource state resolves to. The selector keeps the failure's message
/// key, not its sentence, so a language switch re-reads it in the new
/// language without waiting for the next load.
class MonitoringStatusMessage extends StatelessWidget {
  const MonitoringStatusMessage({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        MonitoringCubit,
        ResourceState<List<MonitoringPersonRow>>,
        ({InsightPhase phase, String? failureKey, bool showEmpty})
      >(
        selector: (state) => switch (state) {
          ResourceLoading<List<MonitoringPersonRow>>() => (
            phase: InsightPhase.loading,
            failureKey: null,
            showEmpty: false,
          ),
          ResourceFailed<List<MonitoringPersonRow>>(:final failure) => (
            phase: InsightPhase.failed,
            failureKey: failure.messageKey,
            showEmpty: false,
          ),
          ResourceLoaded<List<MonitoringPersonRow>>(:final data) => (
            phase: InsightPhase.ready,
            failureKey: null,
            showEmpty: data.every((row) => !row.active),
          ),
        },
        builder: (context, status) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (status.failureKey case final String key)
              InsightMessageCard(message: strings(key)),
            if (status.phase == InsightPhase.loading)
              FlowLoadingView(size: 64, inCard: true),
            if (status.showEmpty)
              InsightMessageCard(message: strings('monitoringEmpty')),
          ],
        ),
      );
}

/// The active people for the year, one row each; absent while there are
/// none to show, so the status sentence above stands alone.
class MonitoringPeopleCard extends StatelessWidget {
  const MonitoringPeopleCard({super.key});

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        MonitoringCubit,
        ResourceState<List<MonitoringPersonRow>>,
        List<MonitoringPersonRow>
      >(
        selector: (state) => switch (state) {
          ResourceLoaded<List<MonitoringPersonRow>>(:final data) =>
            data.where((row) => row.active).toList(),
          _ => const <MonitoringPersonRow>[],
        },
        builder: (context, rows) => rows.isEmpty
            ? const SizedBox.shrink()
            : FlowCard(
                child: Column(
                  children: [
                    for (final row in rows) MonitoringPersonTile(row: row),
                  ],
                ),
              ),
      );
}
