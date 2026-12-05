import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'screens.dart';
import 'strings.dart';
import 'theme.dart';

String _size(int b) => b < 1024 ? '$b B' : b < 1024 * 1024 ? '${(b / 1024).toStringAsFixed(1)} KB' : '${(b / (1024 * 1024)).toStringAsFixed(1)} MB';

/// The archive, read side: search the legacy records the account may see and open one. The server scopes every call to the account's factories.
class ArchiveScreen extends StatefulWidget {
  const ArchiveScreen({super.key, required this.session, required this.crossSearch, required this.onOpenDoc, this.sites = const []});
  final Session session;
  final bool crossSearch;
  final void Function(String id) onOpenDoc;
  final List<Map<String, dynamic>> sites;
  @override
  State<ArchiveScreen> createState() => _ArchiveScreenState();
}

class _ArchiveScreenState extends State<ArchiveScreen> {
  final _q = TextEditingController();
  String? _site;
  late Future<Map<String, dynamic>> _data;
  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    _data = _fetch();
  }

  Future<Map<String, dynamic>> _fetch() => widget.session.api.getMap('/archive/items?page=1${_q.text.trim().isEmpty ? '' : '&q=${Uri.encodeQueryComponent(_q.text.trim())}'}${_site == null ? '' : '&site_id=${Uri.encodeQueryComponent(_site!)}'}');

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop())),
      body: FutureBuilder<Map<String, dynamic>>(
        future: _data,
        builder: (context, snap) {
          final items = ((snap.data?['items'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>();
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('archive.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('archive.subtitle'), style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            FlowField(label: t('searchPlain'), controller: _q, rtlAware: true, hint: t(widget.crossSearch ? 'archive.searchPlaceholderCross' : 'archive.searchPlaceholder'), onSubmitted: (_) { final f = _fetch(); setState(() { _data = f; }); }),
            if (widget.sites.length > 1) Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: DropdownButton<String?>(
              isExpanded: true,
              value: _site,
              hint: Text(t('factory')),
              items: [DropdownMenuItem(value: null, child: Text(t('allFactories'))), for (final si in widget.sites) DropdownMenuItem(value: '${si['id']}', child: Text('${si['code'] ?? si['nameEn']}'))],
              onChanged: (v) { _site = v; final f = _fetch(); setState(() { _data = f; }); },
            )),
            const SizedBox(height: Tk.s4),
            if (snap.connectionState != ConnectionState.done) const FlowCard(child: Skeleton())
            else if (snap.hasError) FlowCard(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted)))
            else if (items.isEmpty) FlowCard(child: Center(child: Text(_q.text.trim().isEmpty ? t('archive.empty') : t('archive.noResults'), style: flowText(Tk.tSm, color: Tk.muted))))
            else
              for (final r in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: FlowCard(
                    onTap: () => Navigator.of(context).push(flowRoute((_) => ArchiveItemScreen(session: widget.session, id: '${r['id']}', onOpenDoc: widget.onOpenDoc))),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Expanded(child: Text('${r['title']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tMd, w: FontWeight.w600))),
                        FlowBadge('${r['typeCode']}', tone: Tone.neutral),
                      ]),
                      const SizedBox(height: Tk.s1),
                      Text('${r['docDate']} · ${r['siteCode']}${r['referenceNo'] == null ? '' : ' · ${r['referenceNo']}'}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.subtle)),
                      const SizedBox(height: Tk.s1),
                      Text('${t('archive.files')}: ${r['fileCount']}', style: flowText(Tk.tXs, color: Tk.muted)),
                    ]),
                  ),
                ),
          ]);
        },
      ),
    );
  }
}

/// One archive record: details, its files and the live documents linked to it. Read only.
class ArchiveItemScreen extends StatelessWidget {
  const ArchiveItemScreen({super.key, required this.session, required this.id, required this.onOpenDoc});
  final Session session;
  final String id;
  final void Function(String id) onOpenDoc;

  @override
  Widget build(BuildContext context) {
    final t = session.strings;
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop())),
      body: FutureBuilder<Map<String, dynamic>>(
        future: session.api.getMap('/archive/items/$id'),
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) return const Padding(padding: EdgeInsets.all(Tk.s4), child: FlowCard(child: Skeleton()));
          if (snap.hasError) return Center(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted)));
          final item = snap.data!['item'] as Map<String, dynamic>;
          final files = ((snap.data!['files'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>();
          final links = ((snap.data!['links'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>();
          Widget row(String k, String v) => Padding(padding: const EdgeInsets.only(bottom: Tk.s2), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                SizedBox(width: 110, child: Text(k, style: flowText(Tk.tXs, color: Tk.muted))),
                Expanded(child: Text(v, style: flowText(Tk.tSm))),
              ]));
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text('${item['title']}', style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2)),
            const SizedBox(height: Tk.s4),
            FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              row(t('type'), '${item['typeCode']}'),
              row(t('archive.date'), '${item['docDate']}'),
              row(t('factory'), '${item['siteCode']}'),
              if (item['referenceNo'] != null) row(t('archive.reference'), '${item['referenceNo']}'),
              if (item['notes'] != null) row(t('archive.notes'), '${item['notes']}'),
            ])),
            const SizedBox(height: Tk.s3),
            FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(t('archive.files'), style: flowText(Tk.tMd, w: FontWeight.w600)),
              const SizedBox(height: Tk.s2),
              if (files.isEmpty) Text('-', style: flowText(Tk.tSm, color: Tk.muted)),
              for (final f in files) Padding(padding: const EdgeInsets.only(bottom: Tk.s2), child: Row(children: [
                const Icon(LucideIcons.paperclip, size: 16, color: Tk.muted),
                const SizedBox(width: Tk.s2),
                Expanded(child: Text('${f['fileName']}', maxLines: 1, overflow: TextOverflow.ellipsis, textDirection: TextDirection.ltr, style: flowText(Tk.tSm))),
                Text(_size((f['byteSize'] as num?)?.toInt() ?? 0), textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.muted)),
              ])),
            ])),
            const SizedBox(height: Tk.s3),
            FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(t('archive.linkedDocs'), style: flowText(Tk.tMd, w: FontWeight.w600)),
              const SizedBox(height: Tk.s2),
              if (links.isEmpty) Text(t('archive.noLinks'), style: flowText(Tk.tSm, color: Tk.muted)),
              for (final l in links) GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () => onOpenDoc('${l['documentId']}'),
                child: Padding(padding: const EdgeInsets.symmetric(vertical: Tk.s2), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${l['number'] ?? '-'}', textDirection: TextDirection.ltr, style: flowText(Tk.tSm, w: FontWeight.w600)),
                  Text('${l['summary'] ?? ''}', maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tXs, color: Tk.muted)),
                ])),
              ),
            ])),
          ]);
        },
      ),
    );
  }
}
