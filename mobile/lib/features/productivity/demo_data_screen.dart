import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/insight_top_bar.dart';
import 'package:flow_mobile/features/productivity/demo_data_cubit.dart';

/// Demo data (#51) on the phone: a top approver creates clearly marked
/// `[Demo]` draft papers to explore Flow and removes them in one action.
/// They are the approver's own drafts, never submitted; types needing
/// required fields are skipped and named. The server refuses everyone else,
/// and this screen says so instead of pretending. The demo location
/// toggle isolates demo papers in their own marked location; there are
/// no demo accounts, so no extra sign-in surface.
class DemoDataScreen extends StatelessWidget {
  const DemoDataScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => DemoDataCubit(context.read<ProductivityRepository>()),
    child: const DemoDataView(),
  );
}

class DemoDataView extends StatelessWidget {
  const DemoDataView({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: const InsightTopBar(),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
        children: [
          Text(t('demoDataTitle'), style: flowText(Tk.tLg, w: FontWeight.w600)),
          const SizedBox(height: Tk.s2),
          Text(
            t('demoDataHint'),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s4),
          FlowCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                DemoDataStatusLines(strings: t),
                const SizedBox(height: Tk.s4),
                DemoDataActions(strings: t),
                const DemoDataNote(),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// How many demo drafts exist and whether the demo location is on; a
/// refused read says so where the count would be.
class DemoDataStatusLines extends StatelessWidget {
  const DemoDataStatusLines({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        DemoDataCubit,
        DemoDataState,
        ({int? demoDrafts, bool tenantActive})
      >(
        selector: (state) =>
            (demoDrafts: state.demoDrafts, tenantActive: state.tenantActive),
        builder: (context, status) => Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              status.demoDrafts == null
                  ? strings('demoDataRefused')
                  : strings('demoDataCount')
                        .replaceAll('{count}', '${status.demoDrafts}'),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
            const SizedBox(height: Tk.s2),
            Text(
              status.tenantActive
                  ? strings('demoDataTenantOn')
                  : strings('demoDataTenantOff'),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          ],
        ),
      );
}

class DemoDataActions extends StatelessWidget {
  const DemoDataActions({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        DemoDataCubit,
        DemoDataState,
        ({int? demoDrafts, bool tenantActive, bool busy})
      >(
        selector: (state) => (
          demoDrafts: state.demoDrafts,
          tenantActive: state.tenantActive,
          busy: state.busy,
        ),
        builder: (context, selection) {
          final count = selection.demoDrafts;
          final cubit = context.read<DemoDataCubit>();
          return Wrap(
            spacing: Tk.s3,
            runSpacing: Tk.s3,
            children: [
              FilledButton(
                onPressed: selection.busy || count == null
                    ? null
                    : () => cubit.act('create', strings),
                child: Text(strings('demoDataCreate')),
              ),
              OutlinedButton(
                onPressed: selection.busy || count == null || count == 0
                    ? null
                    : () => cubit.act('remove', strings),
                child: Text(strings('demoDataRemove')),
              ),
              OutlinedButton(
                onPressed: selection.busy || count == null
                    ? null
                    : () => cubit.act(
                        selection.tenantActive ? 'tenant_off' : 'tenant_on',
                        strings,
                      ),
                child: Text(
                  selection.tenantActive
                      ? strings('demoDataTenantTurnOff')
                      : strings('demoDataTenantTurnOn'),
                ),
              ),
            ],
          );
        },
      );
}

/// The sentence the last action left behind, when there is one.
class DemoDataNote extends StatelessWidget {
  const DemoDataNote({super.key});

  @override
  Widget build(BuildContext context) =>
      BlocSelector<DemoDataCubit, DemoDataState, String?>(
        selector: (state) => state.note,
        builder: (context, note) => note == null
            ? const SizedBox.shrink()
            : Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const SizedBox(height: Tk.s3),
                  Text(note, style: flowText(Tk.tSm, color: Palette.muted)),
                ],
              ),
      );
}
