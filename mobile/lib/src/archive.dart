import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'screens.dart';
import 'strings.dart';
import 'theme.dart';

String _size(int b) => b < 1024 ? '$b B' : b < 1024 * 1024 ? '${(b / 1024).toStringAsFixed(1)} KB' : '${(b / (1024 * 1024)).toStringAsFixed(1)} MB';

/// The archive, read side: search the legacy records the account may see and open one. The server scopes every call to the account's factories.
class ArchiveScreen extends StatefulWidget {
  const ArchiveScreen({super.key, required this.session, required this.crossSearch, required this.onOpenDoc, this.sites = const [], this.canUpload = false, this.canManage = false, this.canDelete = false});
  final Session session;
  final bool crossSearch;
  final void Function(String id) onOpenDoc;
  final List<Map<String, dynamic>> sites;
  final bool canUpload;
  final bool canManage;
  final bool canDelete;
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

  Future<void> _addItem() async {
    final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Tk.surface, builder: (_) => _AddSheet(session: widget.session, sites: widget.sites));
    if (ok == true) { final f = _fetch(); setState(() { _data = f; }); }
  }

  Future<void> _bulk() async {
    final ok = await showModalBottomSheet<String>(context: context, isScrollControlled: true, backgroundColor: Tk.surface, builder: (_) => _BulkSheet(session: widget.session, sites: widget.sites));
    if (ok != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(ok)));
      final f = _fetch();
      setState(() { _data = f; });
    }
  }

  Future<void> _policy() async {
    final t = widget.session.strings;
    int days;
    try {
      days = ((await widget.session.api.getMap('/archive/policy'))['autoArchiveDays'] as num).toInt();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failureText(t, e))));
      return;
    }
    if (!mounted) return;
    final ctl = TextEditingController(text: '$days');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('archive.ruleTitle')),
        content: FlowField(label: t('archive.ruleLabel'), controller: ctl, hint: t('archive.ruleHint'), keyboard: TextInputType.number),
        actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))), FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('save')))],
      ),
    );
    if (ok != true) return;
    final v = int.tryParse(ctl.text.trim());
    if (v == null || v < 0 || v > 3650) return;
    try {
      await widget.session.api.put('/archive/policy', {'autoArchiveDays': v});
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t('archive.ruleSaved'))));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failureText(t, e))));
    }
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
            if (widget.canUpload || widget.canManage) Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: Wrap(spacing: Tk.s2, children: [
              if (widget.canUpload) FilledButton(onPressed: _addItem, child: Text(t('archive.add'))),
              if (widget.canUpload) OutlinedButton(onPressed: _bulk, child: Text(t('archive.bulk'))),
              if (widget.canManage) OutlinedButton(onPressed: _policy, child: Text(t('archive.ruleButton'))),
            ])),
            if (snap.connectionState != ConnectionState.done) const FlowCard(child: Skeleton())
            else if (snap.hasError) FlowCard(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted)))
            else if (items.isEmpty) FlowCard(child: Center(child: Text(_q.text.trim().isEmpty ? t('archive.empty') : t('archive.noResults'), style: flowText(Tk.tSm, color: Tk.muted))))
            else
              for (final r in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: FlowCard(
                    onTap: () => Navigator.of(context).push(flowRoute((_) => ArchiveItemScreen(session: widget.session, id: '${r['id']}', onOpenDoc: widget.onOpenDoc, canUpload: widget.canUpload, canDelete: widget.canDelete))),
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

/// One archive record: details, its files and the live documents linked to it. Upload/download/link/delete appear only with the matching capability; the server enforces all of them.
class ArchiveItemScreen extends StatefulWidget {
  const ArchiveItemScreen({super.key, required this.session, required this.id, required this.onOpenDoc, this.canUpload = false, this.canDelete = false});
  final Session session;
  final String id;
  final void Function(String id) onOpenDoc;
  final bool canUpload;
  final bool canDelete;
  @override
  State<ArchiveItemScreen> createState() => _ArchiveItemScreenState();
}

class _ArchiveItemScreenState extends State<ArchiveItemScreen> {
  late Future<Map<String, dynamic>> _data;
  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    _data = widget.session.api.getMap('/archive/items/${widget.id}');
  }

  void _reload() {
    final f = widget.session.api.getMap('/archive/items/${widget.id}');
    setState(() { _data = f; });
  }

  void _toast(Object e) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e is String ? e : failureText(t, e))));

  Future<void> _upload() async {
    fp.PlatformFile? f;
    try {
      f = await fp.FilePicker.pickFile();
    } catch (_) {
      return;
    }
    if (f == null) return;
    try {
      await widget.session.api.uploadMap('/archive/items/${widget.id}/files', f.name, await f.readAsBytes());
      if (mounted) _toast(t('archive.fileAdded'));
      _reload();
    } catch (e) {
      if (mounted) _toast(e);
    }
  }

  Future<void> _download(Map<String, dynamic> f) async {
    try {
      final bytes = await widget.session.api.download('/archive/files/${f['id']}/download');
      try {
        await fp.FilePicker.saveFile(fileName: '${f['fileName']}', bytes: Uint8List.fromList(bytes));
      } catch (_) {
        // No save dialog on this platform; the bytes were still fetched.
      }
    } catch (e) {
      if (mounted) _toast(e);
    }
  }

  Future<void> _link() async {
    final ctl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('archive.link')),
        content: FlowField(label: t('archive.linkPlaceholder'), controller: ctl, hint: 'CDV-F1-2026-00001'),
        actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))), FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('archive.link')))],
      ),
    );
    if (ok != true || ctl.text.trim().isEmpty) return;
    try {
      await widget.session.api.postMap('/archive/items/${widget.id}/links', {'documentNumber': ctl.text.trim()});
      if (mounted) _toast(t('archive.linked'));
      _reload();
    } catch (e) {
      if (mounted) _toast(e);
    }
  }

  Future<void> _unlink(String documentId) async {
    try {
      await widget.session.api.delete('/archive/items/${widget.id}/links/$documentId');
      _reload();
    } catch (e) {
      if (mounted) _toast(e);
    }
  }

  Future<void> _delete() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('delete')),
        content: Text(t('archive.deleteConfirm')),
        actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))), FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('confirm')))],
      ),
    );
    if (ok != true) return;
    try {
      await widget.session.api.delete('/archive/items/${widget.id}');
      if (mounted) { _toast(t('archive.deleted')); Navigator.of(context).pop(); }
    } catch (e) {
      if (mounted) _toast(e);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop()), actions: [
        if (widget.canDelete) RoundIconButton(icon: LucideIcons.trash2, tooltip: t('delete'), onPressed: _delete),
      ]),
      body: FutureBuilder<Map<String, dynamic>>(
        future: _data,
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
              Row(children: [
                Expanded(child: Text(t('archive.files'), style: flowText(Tk.tMd, w: FontWeight.w600))),
                if (widget.canUpload) TextButton(onPressed: _upload, child: Text(t('archive.uploadMore'))),
              ]),
              const SizedBox(height: Tk.s2),
              if (files.isEmpty) Text('-', style: flowText(Tk.tSm, color: Tk.muted)),
              for (final f in files) Padding(padding: const EdgeInsets.only(bottom: Tk.s2), child: Row(children: [
                const Icon(LucideIcons.paperclip, size: 16, color: Tk.muted),
                const SizedBox(width: Tk.s2),
                Expanded(child: Text('${f['fileName']}', maxLines: 1, overflow: TextOverflow.ellipsis, textDirection: TextDirection.ltr, style: flowText(Tk.tSm))),
                Text(_size((f['byteSize'] as num?)?.toInt() ?? 0), textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.muted)),
                IconButton(icon: const Icon(LucideIcons.download, size: 18), tooltip: t('download'), onPressed: () => _download(f)),
              ])),
            ])),
            const SizedBox(height: Tk.s3),
            FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Expanded(child: Text(t('archive.linkedDocs'), style: flowText(Tk.tMd, w: FontWeight.w600))),
                if (widget.canUpload) TextButton(onPressed: _link, child: Text(t('archive.link'))),
              ]),
              const SizedBox(height: Tk.s2),
              if (links.isEmpty) Text(t('archive.noLinks'), style: flowText(Tk.tSm, color: Tk.muted)),
              for (final l in links) Row(children: [
                Expanded(child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => widget.onOpenDoc('${l['documentId']}'),
                  child: Padding(padding: const EdgeInsets.symmetric(vertical: Tk.s2), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('${l['number'] ?? '-'}', textDirection: TextDirection.ltr, style: flowText(Tk.tSm, w: FontWeight.w600)),
                    Text('${l['summary'] ?? ''}', maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tXs, color: Tk.muted)),
                  ])),
                )),
                if (widget.canUpload) IconButton(icon: const Icon(LucideIcons.unlink, size: 18), tooltip: t('archive.unlink'), onPressed: () => _unlink('${l['documentId']}')),
              ]),
            ])),
          ]);
        },
      ),
    );
  }
}

/// New archive record: factory, type code, title, optional reference and date, notes.
class _AddSheet extends StatefulWidget {
  const _AddSheet({required this.session, required this.sites});
  final Session session;
  final List<Map<String, dynamic>> sites;
  @override
  State<_AddSheet> createState() => _AddSheetState();
}

class _AddSheetState extends State<_AddSheet> {
  final _type = TextEditingController(), _title = TextEditingController(), _ref = TextEditingController(), _notes = TextEditingController();
  String? _site;
  DateTime? _date;
  bool _busy = false;
  Strings get t => widget.session.strings;

  bool get _valid => (_site != null || widget.sites.isEmpty) && _type.text.trim().isNotEmpty && _title.text.trim().isNotEmpty && _date != null;

  Future<void> _save() async {
    setState(() => _busy = true);
    String two(int n) => n.toString().padLeft(2, '0');
    try {
      await widget.session.api.postMap('/archive/items', {
        'siteId': _site ?? '${widget.sites.first['id']}',
        'typeCode': _type.text.trim(),
        'title': _title.text.trim(),
        if (_ref.text.trim().isNotEmpty) 'referenceNo': _ref.text.trim(),
        'docDate': '${_date!.year}-${two(_date!.month)}-${two(_date!.day)}',
        if (_notes.text.trim().isNotEmpty) 'notes': _notes.text.trim(),
      });
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) { setState(() => _busy = false); ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failureText(t, e)))); }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t('archive.addTitle'), style: flowText(Tk.tLg, w: FontWeight.w600)),
          const SizedBox(height: Tk.s3),
          if (widget.sites.isNotEmpty) ...[
            DropdownButton<String>(
              isExpanded: true,
              value: _site,
              hint: Text(t('factory')),
              items: [for (final si in widget.sites) DropdownMenuItem(value: '${si['id']}', child: Text('${si['code'] ?? si['nameEn']}'))],
              onChanged: (v) => setState(() => _site = v),
            ),
            const SizedBox(height: Tk.s3),
          ],
          FlowField(label: t('type'), controller: _type, onChanged: (_) => setState(() {})),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('archive.fieldTitle'), controller: _title, rtlAware: true, onChanged: (_) => setState(() {})),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('archive.reference'), controller: _ref, onChanged: (_) => setState(() {})),
          const SizedBox(height: Tk.s3),
          OutlinedButton(onPressed: () async { final d = await showDatePicker(context: context, initialDate: DateTime.now(), firstDate: DateTime(1900), lastDate: DateTime(2100)); if (d != null) setState(() => _date = d); }, child: Text('${t('archive.docDate')}: ${_date == null ? '-' : '${_date!.year}-${_date!.month.toString().padLeft(2, '0')}-${_date!.day.toString().padLeft(2, '0')}'}')),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('archive.notes'), controller: _notes, rtlAware: true),
          const SizedBox(height: Tk.s4),
          Row(children: [
            TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
            const Spacer(),
            FilledButton(onPressed: _valid && !_busy ? _save : null, child: Text(t('archive.add'))),
          ]),
        ]),
      ),
    );
  }
}

/// Bulk import: one archive (zip) of legacy files with the factory, type code and date the web form asks for.
class _BulkSheet extends StatefulWidget {
  const _BulkSheet({required this.session, required this.sites});
  final Session session;
  final List<Map<String, dynamic>> sites;
  @override
  State<_BulkSheet> createState() => _BulkSheetState();
}

class _BulkSheetState extends State<_BulkSheet> {
  final _type = TextEditingController();
  String? _site;
  DateTime? _date;
  fp.PlatformFile? _file;
  bool _busy = false;
  Strings get t => widget.session.strings;

  bool get _valid => (_site != null || widget.sites.isEmpty) && _type.text.trim().isNotEmpty && _date != null && _file != null;

  Future<void> _pick() async {
    try {
      final f = await fp.FilePicker.pickFile();
      if (f != null && mounted) setState(() => _file = f);
    } catch (_) {}
  }

  Future<void> _run() async {
    setState(() => _busy = true);
    String two(int n) => n.toString().padLeft(2, '0');
    try {
      final r = await widget.session.api.uploadMap('/archive/import', _file!.name, await _file!.readAsBytes(), fields: {
        'siteId': _site ?? '${widget.sites.first['id']}',
        'typeCode': _type.text.trim(),
        'docDate': '${_date!.year}-${two(_date!.month)}-${two(_date!.day)}',
      });
      if (mounted) {
        Navigator.of(context).pop(t('archive.importSummary').replaceAll('{created}', '${r['created'] ?? 0}').replaceAll('{duplicates}', '${r['duplicates'] ?? 0}').replaceAll('{failed}', '${r['failed'] ?? 0}'));
      }
    } catch (e) {
      if (mounted) { setState(() => _busy = false); ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failureText(t, e)))); }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t('archive.bulk'), style: flowText(Tk.tLg, w: FontWeight.w600)),
          const SizedBox(height: Tk.s2),
          Text(t('archive.bulkHint'), style: flowText(Tk.tXs, color: Tk.muted, height: 1.5)),
          const SizedBox(height: Tk.s3),
          if (widget.sites.isNotEmpty) ...[
            DropdownButton<String>(
              isExpanded: true,
              value: _site,
              hint: Text(t('factory')),
              items: [for (final si in widget.sites) DropdownMenuItem(value: '${si['id']}', child: Text('${si['code'] ?? si['nameEn']}'))],
              onChanged: (v) => setState(() => _site = v),
            ),
            const SizedBox(height: Tk.s3),
          ],
          FlowField(label: t('type'), controller: _type, onChanged: (_) => setState(() {})),
          const SizedBox(height: Tk.s3),
          OutlinedButton(onPressed: () async { final d = await showDatePicker(context: context, initialDate: DateTime.now(), firstDate: DateTime(1900), lastDate: DateTime(2100)); if (d != null) setState(() => _date = d); }, child: Text('${t('archive.docDate')}: ${_date == null ? '-' : '${_date!.year}-${_date!.month.toString().padLeft(2, '0')}-${_date!.day.toString().padLeft(2, '0')}'}')),
          const SizedBox(height: Tk.s3),
          OutlinedButton(onPressed: _pick, child: Text(_file == null ? t('archive.bulk') : _file!.name)),
          const SizedBox(height: Tk.s4),
          Row(children: [
            TextButton(onPressed: () => Navigator.of(context).pop(null), child: Text(t('cancel'))),
            const Spacer(),
            FilledButton(onPressed: _valid && !_busy ? _run : null, child: Text(t('archive.bulk'))),
          ]),
        ]),
      ),
    );
  }
}
