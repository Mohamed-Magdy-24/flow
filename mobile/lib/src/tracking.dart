import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'screens.dart';
import 'strings.dart';
import 'theme.dart';

/// Formats a waiting time as days and hours, the same way the web does.
String waitedText(Strings t, int hours) {
  if (hours >= 24) {
    final d = hours ~/ 24, h = hours % 24;
    return h == 0 ? t('tracking.daysOnly').replaceAll('{days}', '$d') : t('tracking.daysHours').replaceAll('{days}', '$d').replaceAll('{hours}', '$h');
  }
  return t('tracking.hoursOnly').replaceAll('{hours}', '$hours');
}

/// Paper tracking: documents that stopped moving, and who holds how many. The server scopes both lists to the factories this account may see.
class TrackingScreen extends StatefulWidget {
  const TrackingScreen({super.key, required this.session, required this.onOpenDoc, this.sites = const []});
  final Session session;
  final void Function(String id) onOpenDoc;
  final List<Map<String, dynamic>> sites;
  @override
  State<TrackingScreen> createState() => _TrackingScreenState();
}

class _TrackingScreenState extends State<TrackingScreen> {
  int _hours = 24;
  String? _site;
  late Future<List<Map<String, dynamic>>> _stuck;
  late Future<List<Map<String, dynamic>>> _load;

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  void _refresh() {
    final api = widget.session.api;
    _stuck = api.getMap('/tracking/stuck?hours=$_hours${_site == null ? '' : '&siteId=${Uri.encodeQueryComponent(_site!)}'}').then((m) => ((m['items'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>());
    _load = api.getMap('/tracking/workload${_site == null ? '' : '?siteId=${Uri.encodeQueryComponent(_site!)}'}').then((m) => ((m['holders'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>());
  }

  Widget _section<T>(Strings t, Future<List<Map<String, dynamic>>> f, String empty, Widget Function(Map<String, dynamic>) row) => FutureBuilder<List<Map<String, dynamic>>>(
        future: f,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) return const FlowCard(child: Skeleton());
          if (snap.hasError) return FlowCard(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted)));
          final items = snap.data!;
          if (items.isEmpty) return FlowCard(child: Center(child: Text(empty, style: flowText(Tk.tSm, color: Tk.muted))));
          return Column(children: [for (final r in items) Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: row(r))]);
        },
      );

  @override
  Widget build(BuildContext context) {
    final t = widget.session.strings;
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop())),
      body: ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
        Text(t('tracking.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
        const SizedBox(height: Tk.s2),
        Text(t('tracking.subtitle'), style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
        const SizedBox(height: Tk.s5),
        if (widget.sites.length > 1) Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: DropdownButton<String?>(
          isExpanded: true,
          value: _site,
          hint: Text(t('factory')),
          items: [DropdownMenuItem(value: null, child: Text(t('allFactories'))), for (final si in widget.sites) DropdownMenuItem(value: '${si['id']}', child: Text('${si['code'] ?? si['nameEn']}'))],
          onChanged: (v) => setState(() { _site = v; _refresh(); }),
        )),
        Text(t('tracking.stuckTitle'), style: flowText(Tk.tMd, w: FontWeight.w600)),
        const SizedBox(height: Tk.s3),
        Text(t('tracking.waitingAtLeast'), style: flowText(Tk.tXs, color: Tk.muted)),
        const SizedBox(height: Tk.s2),
        Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
          for (final h in const [4, 24, 48, 72, 168])
            ChoiceChip(
              label: Text(waitedText(t, h)),
              selected: _hours == h,
              onSelected: (_) => setState(() { _hours = h; _refresh(); }),
            ),
        ]),
        const SizedBox(height: Tk.s3),
        _section(t, _stuck, t('tracking.noneStuck'), (r) {
          final role = '${r['roleCode'] ?? ''}';
          return FlowCard(
            onTap: () => widget.onOpenDoc('${r['id']}'),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Expanded(child: Text('${r['number'] ?? '-'}', textDirection: TextDirection.ltr, style: flowText(Tk.tMd, w: FontWeight.w600))),
                FlowBadge(waitedText(t, (r['hours'] as num?)?.toInt() ?? 0), tone: Tone.warning),
              ]),
              const SizedBox(height: Tk.s1),
              Text('${r['summary'] ?? ''}', maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
              const SizedBox(height: Tk.s1),
              Text('${r['typeCode'] ?? ''} · ${r['siteCode'] ?? ''} · ${t('tracking.stepN').replaceAll('{step}', '${r['step']}')}${role.isEmpty ? '' : ' · ${t('role.$role')}'}', style: flowText(Tk.tXs, color: Tk.subtle)),
            ]),
          );
        }),
        const SizedBox(height: Tk.s5),
        Text(t('tracking.loadTitle'), style: flowText(Tk.tMd, w: FontWeight.w600)),
        const SizedBox(height: Tk.s3),
        _section(t, _load, t('tracking.noneHeld'), (r) => FlowCard(
              onTap: r['oldestDocumentId'] == null ? null : () => widget.onOpenDoc('${r['oldestDocumentId']}'),
              child: Row(children: [
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${r['name']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
                  const SizedBox(height: Tk.s1),
                  Text('${t('tracking.oldest')}: ${r['oldestNumber'] ?? '-'} · ${waitedText(t, (r['oldestHours'] as num?)?.toInt() ?? 0)}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.subtle)),
                ])),
                FlowBadge('${r['count']}', tone: Tone.info),
              ]),
            )),
      ]),
    );
  }
}
