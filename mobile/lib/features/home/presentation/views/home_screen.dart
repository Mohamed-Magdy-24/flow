import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/home/presentation/cubit/home_cubit.dart';

/// Home, as on the web: greeting, the dashboard numbers the account may see, the stage mix, your counts and your recent documents.
/// Every number comes from the same endpoints the web home uses, so the server decides what each account sees.
class HomeView extends StatelessWidget {
  const HomeView({
    super.key,
    required this.me,
    required this.approver,
    required this.onOpenDoc,
    required this.onGo,
    this.sites = const [],
    this.onSite,
    this.now,
  });
  final Map<String, dynamic>? me;
  final bool approver;
  final void Function(String id) onOpenDoc;
  final void Function(String target) onGo;
  final List<Map<String, dynamic>> sites;
  final VoidCallback? onSite;

  /// Clock for the greeting; tests inject a fixed time. Defaults to the real clock.
  final DateTime Function()? now;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => HomeCubit(
      context.read<HomeRepository>(),
      approver: approver,
      dashboards:
          ((me?['effective'] as Map<String, dynamic>?) ??
              const {})['dashboards'] ==
          true,
    ),
    child: _HomeBody(screen: this),
  );
}

class _HomeBody extends StatelessWidget {
  const _HomeBody({required this.screen});
  final HomeView screen;
  Map<String, dynamic>? get me => screen.me;
  bool get approver => screen.approver;
  List<Map<String, dynamic>> get sites => screen.sites;
  void Function(String) get onOpenDoc => screen.onOpenDoc;
  void Function(String) get onGo => screen.onGo;

  @override
  Widget build(BuildContext context) =>
      BlocBuilder<HomeCubit, ResourceState<HomeSummary>>(
        builder: (context, state) => _page(context, state),
      );

  Widget _page(BuildContext context, ResourceState<HomeSummary> state) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<HomeCubit>();
    final hour = (screen.now ?? DateTime.now)().hour;
    final greeting = hour < 12
        ? t('home.morning')
        : hour < 18
        ? t('home.afternoon')
        : t('home.evening');
    final first = '${me?['fullName'] ?? ''}'.split(' ').first;
    final d = state is ResourceLoaded<HomeSummary> ? state.data : null;
    final dash = d?.dashboard;
    final byMonth = d?.byMonth ?? const <Map<String, dynamic>>[];
    final pending = d?.pendingByStage ?? const <Map<String, dynamic>>[];
    final submitted = d?.submitted;
    final returnedPct = d?.returnedPercent;
    final thisMonth = d?.thisMonth;
    final delta = d?.monthDelta;
    final pendingTotal = d?.pendingTotal;
    final maxCount = d?.maxPending ?? 1;
    // Without this the page printed the greeting and then "0 waiting" over numbers it never got.
    if (state is ResourceFailed<HomeSummary>) {
      return FlowRefreshIndicator(
        onRefresh: cubit.reload,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.fromLTRB(context.pagePad, Tk.s5, context.pagePad, Tk.s8),
          children: [
            PageIn(
              child: Text(
                '$greeting${t.isAr ? '، ' : ', '}${Strings.iso(first)}',
                style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2),
              ),
            ),
            const SizedBox(height: Tk.s4),
            FlowFailed(
              message: state.failure.sentence(t),
              onRetry: cubit.reload,
              retryLabel: t('retry'),
            ),
          ],
        ),
      );
    }
    {
      return FlowRefreshIndicator(
        onRefresh: cubit.reload,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.fromLTRB(context.pagePad, Tk.s5, context.pagePad, Tk.s8),
          children: [
            if (sites.length > 1) ...[
              DropdownButton<String?>(
                isExpanded: true,
                value: cubit.activeSite,
                hint: Text(t('factory')),
                items: [
                  DropdownMenuItem(value: null, child: Text(t('allFactories'))),
                  for (final si in sites)
                    DropdownMenuItem(
                      value: '${si['id']}',
                      child: Text('${si['code'] ?? si['nameEn']}'),
                    ),
                ],
                onChanged: (v) {
                  cubit.activeSite = v;
                  screen.onSite?.call();
                },
              ),
              const SizedBox(height: Tk.s3),
            ],
            PageIn(
              child: Text(
                '$greeting${t.isAr ? '، ' : ', '}${Strings.iso(first)}',
                style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2),
              ),
            ),
            if (d != null && approver) ...[
              const SizedBox(height: Tk.s2),
              PageIn(
                child: Text(
                  t('home.subtitle')
                      .replaceAll('{awaiting}', '${d.awaiting}')
                      .replaceAll('{mine}', '${d.review + d.returned}'),
                  style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                ),
              ),
            ],
            const SizedBox(height: Tk.s4),
            if (approver)
              PageIn(
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: FilledButton(
                    onPressed: () => onGo('approvals'),
                    style: FilledButton.styleFrom(
                      backgroundColor: Palette.accent,
                      foregroundColor: Palette.accentInk,
                      minimumSize: const Size(0, Tk.control),
                      padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(Tk.rSm),
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          t('home.queue'),
                          style: flowText(
                            Tk.tSm,
                            w: FontWeight.w700,
                            color: Palette.accentInk,
                          ),
                        ),
                        if (d != null) ...[
                          const SizedBox(width: Tk.s2),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6),
                            decoration: BoxDecoration(
                              color: Tk.tint(Palette.accentInk, 0.22),
                              borderRadius: BorderRadius.circular(Tk.rXs),
                            ),
                            child: Text(
                              '${d.awaiting}',
                              textDirection: TextDirection.ltr,
                              style: flowText(
                                Tk.t2xs,
                                w: FontWeight.w700,
                                color: Palette.accentInk,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
            if (dash != null) ...[
              const SizedBox(height: Tk.s4),
              PageIn(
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
                        t('home.throughput').toUpperCase(),
                        style: flowText(
                          Tk.t2xs,
                          w: FontWeight.w700,
                          color: Palette.heroMuted,
                          letter: Tk.trackLabel,
                        ),
                      ),
                      const SizedBox(height: Tk.s1),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          if (thisMonth?['submitted'] case final num count)
                            Text(
                              '$count',
                              textDirection: TextDirection.ltr,
                              style: flowText(
                                Tk.tHero,
                                w: FontWeight.w700,
                                color: Palette.heroText,
                                height: 1.0,
                                letter: -0.03,
                              ),
                            ),
                          const SizedBox(width: Tk.s2),
                          Padding(
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Text(
                              t('home.thisMonth'),
                              style: flowText(Tk.tXs, color: Palette.heroMuted),
                            ),
                          ),
                        ],
                      ),
                      if (delta != null)
                        Padding(
                          padding: const EdgeInsets.only(top: Tk.s2),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: Tk.tint(Palette.heroText, 0.12),
                              borderRadius: BorderRadius.circular(Tk.rXs),
                            ),
                            child: Text(
                              '${delta >= 0 ? '+' : '-'}${delta.abs()}% ${t('home.vsLastMonth')}',
                              textDirection: TextDirection.ltr,
                              style: flowText(
                                Tk.t2xs,
                                w: FontWeight.w700,
                                color: Palette.heroText,
                              ),
                            ),
                          ),
                        ),
                      const SizedBox(height: Tk.s4),
                      Row(
                        children: [
                          _Kpi('$pendingTotal', t('home.pendingNow')),
                          if (returnedPct != null)
                            _Kpi('$returnedPct%', t('home.returnedRate')),
                          if (thisMonth?['approved'] case final num count)
                            _Kpi('$count', t('home.approvedMonth')),
                        ],
                      ),
                      // A line needs a history to draw. One month of data, or a run of empty months,
                      // is a straight diagonal that means nothing, so nothing is drawn instead.
                      if (byMonth
                              .where((m) => (m['submitted'] as num) > 0)
                              .length >
                          1) ...[
                        const SizedBox(height: Tk.s4),
                        SizedBox(
                          height: (MediaQuery.sizeOf(context).width * 0.25).clamp(72.0, 150.0),
                          width: double.infinity,
                          child: CustomPaint(
                            painter: _LinePainter(
                              [
                                for (final m in byMonth)
                                  (m['submitted'] as num).toDouble(),
                              ],
                              [
                                for (final m in byMonth)
                                  (m['approved'] as num).toDouble(),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: Tk.s4),
              PageIn(
                child: FlowCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CardTitle(t('home.stageMix'), icon: LucideIcons.chartBar),
                      Text(
                        t('home.stageMixSub')
                            .replaceAll('{total}', '$pendingTotal'),
                        style: flowText(Tk.tXs, color: Palette.muted),
                      ),
                      const SizedBox(height: Tk.s3),
                      if (pending.isEmpty)
                        Text(
                          t('home.noPending'),
                          style: flowText(Tk.tSm, color: Palette.muted),
                        ),
                      for (final s in pending)
                        Padding(
                          padding: const EdgeInsets.only(bottom: Tk.s3),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      '${t('home.stage').replaceAll('{n}', '${s['stepNo']}')}  ·  ${t('roles.${s['roleCode']}') == 'roles.${s['roleCode']}' ? Strings.iso('${s['roleCode']}') : t('roles.${s['roleCode']}')}',
                                      style: flowText(
                                        Tk.tSm,
                                        color: Palette.muted,
                                      ),
                                    ),
                                  ),
                                  Text(
                                    '${s['count']}',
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
                                  value: (s['count'] as num) / maxCount,
                                  minHeight: 4,
                                  backgroundColor: Palette.surfaceMuted,
                                  color: Palette.accent,
                                ),
                              ),
                            ],
                          ),
                        ),
                      if (submitted != null &&
                          submitted > 0 &&
                          returnedPct != null)
                        Text(
                          t('home.cleanRate')
                              .replaceAll('{pct}', '${100 - returnedPct}'),
                          style: flowText(
                            Tk.tXs,
                            color: Palette.muted,
                            height: 1.5,
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ],
            const SizedBox(height: Tk.s4),
            PageIn(
              child: LayoutBuilder(
                builder: (context, box) {
                  // Columns follow the available width: one on a foldable,
                  // two on a phone, up to four on a tablet.
                  final cols = (box.maxWidth / 170).floor().clamp(1, 4);
                  final tileWidth = (box.maxWidth - Tk.s3 * (cols - 1)) / cols;
                  Widget tile(Widget child) =>
                      SizedBox(width: tileWidth, child: child);
                  return Wrap(
                    spacing: Tk.s3,
                    runSpacing: Tk.s3,
                    children: [
                      if (approver)
                        tile(
                          _Tile(
                            label: t('home.awaiting'),
                            value: d?.awaiting,
                            highlight: true,
                            onTap: () => onGo('approvals'),
                          ),
                        ),
                      tile(
                        _Tile(
                          label: t('home.returned'),
                          value: d?.returned,
                          onTap: () => onGo('mine'),
                        ),
                      ),
                      tile(
                        _Tile(
                          label: t('home.inReview'),
                          value: d?.review,
                          onTap: () => onGo('mine'),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
            const SizedBox(height: Tk.s4),
            PageIn(
              child: FlowCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            t('home.recent'),
                            style: flowText(Tk.tMd, w: FontWeight.w600),
                          ),
                        ),
                        GestureDetector(
                          onTap: () => onGo('mine'),
                          child: Text(
                            t('home.viewAll'),
                            style: flowText(Tk.tSm, color: Palette.muted),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: Tk.s3),
                    if (state is ResourceLoading<HomeSummary>) const Center(child: FlowLoading(size: 64)),
                    if (d != null && d.recent.isEmpty)
                      Text(
                        t('home.recentEmpty'),
                        style: flowText(Tk.tSm, color: Palette.muted),
                      ),
                    for (final raw in d?.recent ?? const [])
                      GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => onOpenDoc(
                          (raw as Map<String, dynamic>)['id'] as String,
                        ),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: Tk.s2),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '${raw['summary']}',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: flowText(
                                        Tk.tSm,
                                        w: FontWeight.w600,
                                      ),
                                    ),
                                    Text(
                                      '${raw['number'] ?? t('${raw['status']}')}',
                                      textDirection: TextDirection.ltr,
                                      style: flowText(
                                        Tk.tXs,
                                        color: Palette.muted,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: Tk.s2),
                              FlowBadge(
                                t('${raw['status']}'),
                                tone: statusTone('${raw['status']}'),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      );
    }
  }
}

class _Kpi extends StatelessWidget {
  const _Kpi(this.value, this.label);
  final String value, label;
  @override
  Widget build(BuildContext context) => Expanded(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          value,
          textDirection: TextDirection.ltr,
          style: flowText(
            Tk.tLg,
            w: FontWeight.w700,
            color: Palette.heroText,
            letter: -0.03,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          label.toUpperCase(),
          style: flowText(
            10,
            w: FontWeight.w700,
            color: Palette.heroMuted,
            height: 1.3,
            letter: Tk.trackLabel,
          ),
        ),
      ],
    ),
  );
}

class _Tile extends StatelessWidget {
  const _Tile({
    required this.label,
    required this.value,
    required this.onTap,
    this.highlight = false,
  });
  final String label;
  final int? value;
  final VoidCallback onTap;
  final bool highlight;
  @override
  Widget build(BuildContext context) => GestureDetector(
    onTap: onTap,
    child: Container(
      padding: const EdgeInsets.all(Tk.s3),
      decoration: BoxDecoration(
        color: highlight ? Palette.accentSoft : Palette.surface,
        borderRadius: BorderRadius.circular(Tk.rLg),
        border: Border.all(
          color: highlight ? Palette.accentLine : Palette.rule,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: flowText(
              10,
              w: FontWeight.w700,
              color: Palette.subtle,
              height: 1.3,
              letter: Tk.trackLabel,
            ),
          ),
          if (value != null) const SizedBox(height: Tk.s2),
          if (value != null)
            Text(
              '$value',
              textDirection: TextDirection.ltr,
              style: flowText(
                Tk.t2xl,
                w: FontWeight.w700,
                color: Palette.text,
                letter: -0.03,
              ),
            ),
        ],
      ),
    ),
  );
}

class _LinePainter extends CustomPainter {
  _LinePainter(this.a, this.b);
  final List<double> a, b;
  @override
  void paint(Canvas canvas, Size size) {
    final top = [...a, ...b].fold<double>(1, (m, v) => v > m ? v : m);
    Path line(List<double> v) {
      final p = Path();
      for (var i = 0; i < v.length; i++) {
        final x = size.width * i / (v.length - 1);
        final y = size.height - (v[i] / top) * (size.height - 6) - 3;
        i == 0 ? p.moveTo(x, y) : p.lineTo(x, y);
      }
      return p;
    }

    canvas.drawPath(
      line(b),
      Paint()
        ..color = Palette.heroMuted.withValues(alpha: 0.6)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5,
    );
    canvas.drawPath(
      line(a),
      Paint()
        ..color = Palette.accent
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5,
    );
  }

  @override
  bool shouldRepaint(_LinePainter o) => o.a != a || o.b != b;
}
