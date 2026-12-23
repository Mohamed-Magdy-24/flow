import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';

/// The two figures a person wants in their hand before they decide: what is left in a budget, and
/// where the work is piling up. Both are read here and set on the web, and each screen says so.

PreferredSizeWidget _bar(Strings t, BuildContext context) => FlowTopBar(
      leading: RoundIconButton(
        icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
        tooltip: t('back'),
        onPressed: () => Navigator.of(context).pop(),
      ),
    );

/// Money, grouped and isolated so a figure keeps its own direction inside an Arabic line.
String _money(Strings t, Object? value, String currency) => Strings.ltr(formatMoney(value, currency));

String _count(Strings t, Object? value) => '${value is num ? value : num.tryParse('${value ?? ''}') ?? 0}';

/// A row's name in the reader's language. The budget lines name their department and type with a
/// prefix; the dashboard's by-department rows carry a plain name pair.
String _name(Strings t, JsonMap row, String prefix) {
  String pick(String a, String b) => t.isAr ? (a.isEmpty ? b : a) : (b.isEmpty ? a : b);
  final prefixed = pick('${row['${prefix}NameAr'] ?? ''}'.trim(), '${row['${prefix}NameEn'] ?? ''}'.trim());
  if (prefixed.isNotEmpty) return prefixed;
  return pick('${row['nameAr'] ?? ''}'.trim(), '${row['nameEn'] ?? ''}'.trim());
}

class BudgetsScreen extends StatelessWidget {
  const BudgetsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => BudgetsCubit(context.read<InsightRepository>(), DateTime.now().year),
        child: const _BudgetsView(),
      );
}

class _BudgetsView extends StatelessWidget {
  const _BudgetsView();

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocBuilder<BudgetsCubit, ResourceState<List<JsonMap>>>(
      builder: (context, state) {
        final cubit = context.read<BudgetsCubit>();
        final rows = state is ResourceLoaded<List<JsonMap>> ? state.data : const <JsonMap>[];
        return Scaffold(
          appBar: _bar(t, context),
          body: ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('budgetsTitle'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('budgetsSubtitle'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s2),
            Text(t('budgetsReadOnly'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            Row(children: [
              RoundIconButton(icon: LucideIcons.chevronRight, tooltip: t('budgetsPreviousYear'), onPressed: () => cubit.moveYear(-1)),
              Expanded(child: Text(Strings.ltr('${cubit.year}'), textAlign: TextAlign.center, style: flowText(Tk.tLg, w: FontWeight.w600))),
              RoundIconButton(icon: LucideIcons.chevronLeft, tooltip: t('budgetsNextYear'), onPressed: () => cubit.moveYear(1)),
            ]),
            const SizedBox(height: Tk.s4),
            if (state is ResourceFailed<List<JsonMap>>) FlowCard(child: Text(t(state.failure.messageKey), style: flowText(Tk.tSm, color: Palette.muted))),
            if (state is ResourceLoading<List<JsonMap>>) const FlowCard(child: Center(child: FlowLoading(size: 88))),
            if (state is ResourceLoaded<List<JsonMap>> && rows.isEmpty) FlowCard(child: Text(t('budgetsEmpty'), style: flowText(Tk.tSm, color: Palette.muted))),
            for (final line in rows) ...[
              FlowCard(child: _BudgetCard(t: t, line: line)),
              const SizedBox(height: Tk.s3),
            ],
          ]),
        );
      },
    );
  }
}

class _BudgetCard extends StatelessWidget {
  const _BudgetCard({required this.t, required this.line});
  final Strings t;
  final JsonMap line;

  @override
  Widget build(BuildContext context) {
    final currency = '${line['currency'] ?? 'EGP'}';
    final allocated = line['allocated'] as num? ?? 0;
    final remaining = line['remaining'] as num? ?? 0;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(_name(t, line, 'type'), style: flowText(Tk.tMd, w: FontWeight.w600)),
      const SizedBox(height: Tk.s1),
      Text(_name(t, line, 'department'), style: flowText(Tk.tXs, color: Palette.muted)),
      const SizedBox(height: Tk.s3),
      Row(children: [
        Expanded(child: _figure(t, t('budgetsAllocated'), allocated == 0 ? t('budgetsNotSet') : _money(t, allocated, currency))),
        Expanded(child: _figure(t, t('budgetsSpent'), _money(t, line['spent'], currency))),
      ]),
      const SizedBox(height: Tk.s2),
      Row(children: [
        Expanded(child: _figure(t, t('budgetsConsumed'), _money(t, line['consumed'], currency))),
        // Red means one thing: an allocation exists and the money has gone past it. Nothing allocated
        // is an absence, not a warning, and it must not read as an overspend.
        Expanded(child: _figure(t, t('budgetsRemaining'), allocated == 0 ? t('budgetsNotSet') : _money(t, remaining, currency), danger: allocated > 0 && remaining < 0)),
      ]),
    ]);
  }

  Widget _figure(Strings t, String label, String value, {bool danger = false}) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: flowText(Tk.tXs, color: Palette.muted)),
          const SizedBox(height: Tk.s1),
          Text(value, style: flowText(Tk.tSm, w: FontWeight.w600, color: danger ? Palette.danger : Palette.text)),
        ],
      );
}

class DepartmentsScreen extends StatelessWidget {
  const DepartmentsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => DepartmentsCubit(context.read<InsightRepository>()),
        child: const _DepartmentsView(),
      );
}

class _DepartmentsView extends StatelessWidget {
  const _DepartmentsView();

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocBuilder<DepartmentsCubit, ResourceState<JsonMap>>(
      builder: (context, state) {
        final rows = state is ResourceLoaded<JsonMap> ? state.data.list('byDepartment') : const <JsonMap>[];
        return Scaffold(
          appBar: _bar(t, context),
          body: ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('navDashboards'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('dashboardByDepartment'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s2),
            Text(t('dashboardsListOnly'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            if (state is ResourceFailed<JsonMap>) FlowCard(child: Text(t(state.failure.messageKey), style: flowText(Tk.tSm, color: Palette.muted))),
            if (state is ResourceLoading<JsonMap>) const FlowCard(child: Center(child: FlowLoading(size: 88))),
            if (state is ResourceLoaded<JsonMap> && rows.isEmpty) FlowCard(child: Text(t('dashboardEmpty'), style: flowText(Tk.tSm, color: Palette.muted))),
            if (rows.isNotEmpty) FlowCard(child: Column(children: [
              for (final row in rows) ...[
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: Tk.s2),
                  child: Row(children: [
                    Expanded(child: Text(_name(t, row, 'department').isEmpty ? t('dashboardByDepartment') : _name(t, row, 'department'), style: flowText(Tk.tSm, w: FontWeight.w600))),
                    Text('${_count(t, row['count'])} · ${_money(t, row['amount'], 'EGP')}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.muted)),
                  ]),
                ),
                if (row != rows.last) const Divider(height: Tk.s4),
              ],
            ])),
          ]),
        );
      },
    );
  }
}
