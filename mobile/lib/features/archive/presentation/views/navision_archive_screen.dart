import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';

/// The Navision archive: papers read live from NAV through the reader's own
/// connection (or one shared with them), so NAV decides what the account
/// sees. Nothing is copied into Flow.
class NavisionArchiveScreen extends StatefulWidget {
  const NavisionArchiveScreen({super.key});
  @override
  State<NavisionArchiveScreen> createState() => _NavisionArchiveScreenState();
}

class _NavisionArchiveScreenState extends State<NavisionArchiveScreen> {
  final _q = TextEditingController();
  final _type = TextEditingController();
  List<JsonMap> _sources = const [];
  JsonMap? _selected;
  List<JsonMap> _papers = const [];
  bool _loaded = false;
  bool _truncated = false;
  String? _from;
  String? _to;

  @override
  void initState() {
    super.initState();
    _loadSources();
  }

  Future<void> _loadSources() async {
    try {
      final result = await context.read<ArchiveRepository>().navSources();
      if (!mounted) return;
      setState(() {
        _sources = result.list('items');
        _selected = _sources.isEmpty ? null : _sources.first;
        if (_sources.isEmpty) _loaded = true;
      });
      await _loadPapers();
    } catch (e) {
      if (mounted) context.read<NoticeCubit>().fail(e);
    }
  }

  Future<void> _loadPapers() async {
    final source = _selected;
    if (source == null) return;
    try {
      final result = await context.read<ArchiveRepository>().navPapers(
            '${source['integrationId']}',
            '${source['sourceId']}',
            query: _q.text.trim().isEmpty ? null : _q.text.trim(),
            type: _type.text.trim().isEmpty ? null : _type.text.trim(),
            from: _from,
            to: _to,
          );
      if (!mounted) return;
      setState(() {
        _papers = result.list('items');
        _truncated = result['truncated'] == true;
        _loaded = true;
      });
    } catch (e) {
      if (mounted) context.read<NoticeCubit>().fail(e);
    }
  }

  Future<void> _pickDate(bool isFrom) async {
    final picked = await showDatePicker(context: context, initialDate: DateTime.now(), firstDate: DateTime(2000), lastDate: DateTime(2100));
    if (picked == null || !mounted) return;
    final iso = '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    setState(() => isFrom ? _from = iso : _to = iso);
    await _loadPapers();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop())),
      body: ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
        Text(t('archive.tabNavision'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
        const SizedBox(height: Tk.s2),
        Text(t('archive.navHint'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
        const SizedBox(height: Tk.s4),
        if (_sources.isEmpty && _loaded)
          FlowEmpty(t('archive.navNoSources'))
        else if (_sources.isEmpty)
          const FlowCard(child: Center(child: FlowLoading(size: 88)))
        else ...[
          DropdownButton<JsonMap>(
            isExpanded: true,
            value: _selected,
            hint: Text(t('archive.navSource')),
            items: [
              for (final s in _sources)
                DropdownMenuItem(
                  value: s,
                  child: Text(
                    '${t.isAr ? s['connectionNameAr'] : s['connectionNameEn']} · ${s['name']}${s['siteId'] != null ? ' · ${t.isAr ? s['siteNameAr'] ?? s['siteNameEn'] ?? '' : s['siteNameEn'] ?? s['siteNameAr'] ?? ''}' : ''} (${s['mine'] == true ? t('archive.navMine') : s['ownerName'] ?? ''})',
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
            ],
            onChanged: (v) {
              setState(() => _selected = v);
              _loadPapers();
            },
          ),
          FlowField(label: t('searchPlain'), controller: _q, rtlAware: true, onSubmitted: (_) => _loadPapers()),
          FlowField(label: t('archive.navType'), controller: _type, rtlAware: true, onSubmitted: (_) => _loadPapers()),
          Wrap(spacing: Tk.s2, children: [
            OutlinedButton(onPressed: () => _pickDate(true), child: Text('${t('archive.dateFrom')}${_from == null ? '' : ' $_from'}')),
            OutlinedButton(onPressed: () => _pickDate(false), child: Text('${t('archive.dateTo')}${_to == null ? '' : ' $_to'}')),
          ]),
          const SizedBox(height: Tk.s4),
          if (_truncated) Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Text(t('archive.navTruncated'), style: flowText(Tk.tSm, color: Palette.muted))),
          if (_loaded && _papers.isEmpty)
            FlowEmpty(t('archive.navEmpty'))
          else
            for (final paper in _papers)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: FlowCard(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Expanded(child: Text('${paper['title']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tMd, w: FontWeight.w600))),
                      FlowBadge('${paper['type']}', tone: Tone.neutral),
                    ]),
                    const SizedBox(height: Tk.s1),
                    Text('${paper['key']} · ${paper['date'] ?? ''}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.subtle)),
                  ]),
                ),
              ),
        ],
      ]),
    );
  }
}
