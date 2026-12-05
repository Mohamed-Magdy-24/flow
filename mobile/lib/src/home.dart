import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'screens.dart';
import 'strings.dart';
import 'theme.dart';

/// Home, as on the web: greeting, the dashboard numbers the account may see, the stage mix, your counts and your recent documents.
/// Every number comes from the same endpoints the web home uses, so the server decides what each account sees.
class HomeView extends StatefulWidget {
  const HomeView({super.key, required this.session, required this.me, required this.approver, required this.onOpenDoc, required this.onGo, this.sites = const [], this.onSite});
  final Session session;
  final Map<String, dynamic>? me;
  final bool approver;
  final void Function(String id) onOpenDoc;
  final void Function(String target) onGo;
  final List<Map<String, dynamic>> sites;
  final VoidCallback? onSite;
  @override
  State<HomeView> createState() => _HomeViewState();
}

class _HomeViewState extends State<HomeView> {
  late Future<_HomeData> _data = _load();

  Future<_HomeData> _load() async {
    final api = widget.session.api;
    Future<int> total(String path) async {
      try { return ((await api.getMap(path))['total'] as num?)?.toInt() ?? 0; } catch (_) { return 0; }
    }
    final eff = (widget.me?['effective'] as Map<String, dynamic>?) ?? const {};
    Map<String, dynamic>? dash;
    if (eff['dashboards'] == true) {
      try { dash = await api.getMap('/dashboards/summary?months=12'); } catch (_) {}
    }
    List<dynamic> recent = const [];
    try { recent = (await api.getMap('/documents?scope=mine&page=1&page_size=5'))['items'] as List<dynamic>; } catch (_) {}
    return _HomeData(
      awaiting: widget.approver ? await total('/inbox?page=1&page_size=1') : 0,
      review: await total('/documents?status=IN_REVIEW&scope=mine&page=1&page_size=1'),
      returned: await total('/documents?status=RETURNED&scope=mine&page=1&page_size=1'),
      dash: dash,
      recent: recent,
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.session.strings;
    final hour = DateTime.now().hour;
    final greeting = hour < 12 ? t('home.morning') : hour < 18 ? t('home.afternoon') : t('home.evening');
    final first = '${widget.me?['fullName'] ?? ''}'.split(' ').first;
    return FutureBuilder<_HomeData>(
      future: _data,
      builder: (context, snap) {
        final d = snap.data;
        final dash = d?.dash;
        final byMonth = ((dash?['byMonth'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>();
        final pending = ((dash?['pendingByStage'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>();
        final rate = dash?['returnedRate'] as Map<String, dynamic>?;
        final submitted = (rate?['submitted'] as num?)?.toInt() ?? 0;
        final returnedPct = submitted > 0 ? ((rate!['returned'] as num) / submitted * 100).round() : 0;
        final thisMonth = byMonth.isEmpty ? null : byMonth.last;
        final lastMonth = byMonth.length < 2 ? null : byMonth[byMonth.length - 2];
        final delta = (thisMonth != null && lastMonth != null && (lastMonth['submitted'] as num) > 0) ? (((thisMonth['submitted'] as num) - (lastMonth['submitted'] as num)) / (lastMonth['submitted'] as num) * 100).round() : null;
        final pendingTotal = pending.fold<int>(0, (a, s) => a + (s['count'] as num).toInt());
        final maxCount = pending.fold<int>(1, (a, s) => (s['count'] as num).toInt() > a ? (s['count'] as num).toInt() : a);
        return RefreshIndicator(
          color: Tk.inverseBg,
          onRefresh: () async { setState(() { _data = _load(); }); await _data; },
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              if (widget.sites.length > 1) ...[
                DropdownButton<String?>(
                  isExpanded: true,
                  value: widget.session.api.activeSite,
                  hint: Text(t('factory')),
                  items: [DropdownMenuItem(value: null, child: Text(t('allFactories'))), for (final si in widget.sites) DropdownMenuItem(value: '${si['id']}', child: Text('${si['code'] ?? si['nameEn']}'))],
                  onChanged: (v) { widget.session.api.activeSite = v; widget.onSite?.call(); },
                ),
                const SizedBox(height: Tk.s3),
              ],
              PageIn(child: Text('$greeting${t.isAr ? '، ' : ', '}${Strings.iso(first)}', style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2))),
              const SizedBox(height: Tk.s2),
              PageIn(child: Text(t('home.subtitle').replaceAll('{awaiting}', '${d?.awaiting ?? 0}').replaceAll('{mine}', '${(d?.review ?? 0) + (d?.returned ?? 0)}'), style: flowText(Tk.tSm, color: Tk.muted, height: 1.5))),
              const SizedBox(height: Tk.s4),
              if (widget.approver)
                PageIn(child: Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(onPressed: () => widget.onGo('approvals'), child: Text('${t('home.queue')}  ${d?.awaiting ?? 0}')))),
              if (dash != null) ...[
                const SizedBox(height: Tk.s4),
                PageIn(
                  child: Container(
                    padding: const EdgeInsets.all(Tk.s5),
                    decoration: BoxDecoration(color: Tk.inverseBg, borderRadius: BorderRadius.circular(Tk.rLg)),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(t('home.throughput'), style: flowText(Tk.tSm, color: Tk.tint(Tk.inverseText, 0.7))),
                      const SizedBox(height: Tk.s2),
                      Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                        Text('${thisMonth?['submitted'] ?? '-'}', textDirection: TextDirection.ltr, style: flowText(40, w: FontWeight.w600, color: Tk.inverseText, height: 1.1)),
                        const SizedBox(width: Tk.s2),
                        Padding(padding: const EdgeInsets.only(bottom: 6), child: Text(t('home.thisMonth'), style: flowText(Tk.tSm, color: Tk.tint(Tk.inverseText, 0.7)))),
                      ]),
                      if (delta != null) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text('${delta >= 0 ? '+' : '-'}${delta.abs()}% ${t('home.vsLastMonth')}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.tint(Tk.inverseText, 0.8)))),
                      const SizedBox(height: Tk.s4),
                      Row(children: [
                        _Kpi('$pendingTotal', t('home.pendingNow')),
                        _Kpi('$returnedPct%', t('home.returnedRate')),
                        _Kpi('${thisMonth?['approved'] ?? 0}', t('home.approvedMonth')),
                      ]),
                      if (byMonth.length > 1) ...[
                        const SizedBox(height: Tk.s4),
                        SizedBox(height: 90, width: double.infinity, child: CustomPaint(painter: _LinePainter([for (final m in byMonth) (m['submitted'] as num).toDouble()], [for (final m in byMonth) (m['approved'] as num).toDouble()]))),
                      ],
                    ]),
                  ),
                ),
                const SizedBox(height: Tk.s4),
                PageIn(
                  child: FlowCard(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      CardTitle(t('home.stageMix'), icon: LucideIcons.chartBar),
                      Text(t('home.stageMixSub').replaceAll('{total}', '$pendingTotal'), style: flowText(Tk.tXs, color: Tk.muted)),
                      const SizedBox(height: Tk.s3),
                      if (pending.isEmpty) Text(t('home.noPending'), style: flowText(Tk.tSm, color: Tk.muted)),
                      for (final s in pending)
                        Padding(
                          padding: const EdgeInsets.only(bottom: Tk.s3),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Row(children: [
                              Expanded(child: Text('${t('home.stage').replaceAll('{n}', '${s['stepNo']}')}  ·  ${t('role.${s['roleCode']}')}', style: flowText(Tk.tSm, color: Tk.muted))),
                              Text('${s['count']}', textDirection: TextDirection.ltr, style: flowText(Tk.tSm, w: FontWeight.w600)),
                            ]),
                            const SizedBox(height: 6),
                            ClipRRect(borderRadius: BorderRadius.circular(99), child: LinearProgressIndicator(value: (s['count'] as num) / maxCount, minHeight: 6, backgroundColor: Tk.surfaceHover, color: Tk.inverseBg)),
                          ]),
                        ),
                      Text(t('home.cleanRate').replaceAll('{pct}', '${submitted > 0 ? 100 - returnedPct : 100}'), style: flowText(Tk.tXs, color: Tk.muted, height: 1.5)),
                    ]),
                  ),
                ),
              ],
              const SizedBox(height: Tk.s4),
              PageIn(
                child: Row(children: [
                  if (widget.approver) Expanded(child: _Tile(label: t('home.awaiting'), value: d?.awaiting, highlight: true, onTap: () => widget.onGo('approvals'))),
                  if (widget.approver) const SizedBox(width: Tk.s3),
                  Expanded(child: _Tile(label: t('home.returned'), value: d?.returned, onTap: () => widget.onGo('mine'))),
                  const SizedBox(width: Tk.s3),
                  Expanded(child: _Tile(label: t('home.inReview'), value: d?.review, onTap: () => widget.onGo('mine'))),
                ]),
              ),
              const SizedBox(height: Tk.s4),
              PageIn(
                child: FlowCard(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Expanded(child: Text(t('home.recent'), style: flowText(Tk.tMd, w: FontWeight.w600))),
                      GestureDetector(onTap: () => widget.onGo('mine'), child: Text(t('home.viewAll'), style: flowText(Tk.tSm, color: Tk.muted))),
                    ]),
                    const SizedBox(height: Tk.s3),
                    if (snap.connectionState != ConnectionState.done) const Skeleton(),
                    if (d != null && d.recent.isEmpty) Text(t('home.recentEmpty'), style: flowText(Tk.tSm, color: Tk.muted)),
                    for (final raw in d?.recent ?? const [])
                      GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => widget.onOpenDoc((raw as Map<String, dynamic>)['id'] as String),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: Tk.s2),
                          child: Row(children: [
                            Expanded(
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Text('${raw['summary']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: flowText(Tk.tSm, w: FontWeight.w600)),
                                Text('${raw['number'] ?? t('${raw['status']}')}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.muted)),
                              ]),
                            ),
                            const SizedBox(width: Tk.s2),
                            FlowBadge(t('${raw['status']}'), tone: statusTone('${raw['status']}')),
                          ]),
                        ),
                      ),
                  ]),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _HomeData {
  _HomeData({required this.awaiting, required this.review, required this.returned, required this.dash, required this.recent});
  final int awaiting, review, returned;
  final Map<String, dynamic>? dash;
  final List<dynamic> recent;
}

class _Kpi extends StatelessWidget {
  const _Kpi(this.value, this.label);
  final String value, label;
  @override
  Widget build(BuildContext context) => Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(value, textDirection: TextDirection.ltr, style: flowText(Tk.tLg, w: FontWeight.w600, color: Tk.inverseText)),
          Text(label, style: flowText(11.5, color: Tk.tint(Tk.inverseText, 0.7), height: 1.3)),
        ]),
      );
}

class _Tile extends StatelessWidget {
  const _Tile({required this.label, required this.value, required this.onTap, this.highlight = false});
  final String label;
  final int? value;
  final VoidCallback onTap;
  final bool highlight;
  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(Tk.s3),
          decoration: BoxDecoration(color: highlight ? Tk.inverseBg : Tk.surface, borderRadius: BorderRadius.circular(Tk.rLg), border: Border.all(color: Tk.border)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(12, color: highlight ? Tk.tint(Tk.inverseText, 0.75) : Tk.muted, height: 1.3)),
            const SizedBox(height: Tk.s2),
            Text(value == null ? '-' : '$value', textDirection: TextDirection.ltr, style: flowText(Tk.tXl, w: FontWeight.w600, color: highlight ? Tk.inverseText : Tk.text)),
          ]),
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
    canvas.drawPath(line(b), Paint()..color = Colors.white.withValues(alpha: 0.45)..style = PaintingStyle.stroke..strokeWidth = 2);
    canvas.drawPath(line(a), Paint()..color = Colors.white..style = PaintingStyle.stroke..strokeWidth = 2.5);
  }

  @override
  bool shouldRepaint(_LinePainter o) => o.a != a || o.b != b;
}
