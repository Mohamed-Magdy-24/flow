import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/add_archive_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_item_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_list_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/bulk_archive_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_archive_screen.dart';

/// The archive, read side: search the legacy records the account may see and open one. The server scopes every call to the account's factories.
class ArchiveScreen extends StatelessWidget {
  const ArchiveScreen({super.key, required this.crossSearch, required this.onOpenDoc, this.sites = const [], this.canUpload = false, this.canManage = false, this.canDelete = false});
  final bool crossSearch;
  final void Function(String id) onOpenDoc;
  final List<Map<String, dynamic>> sites;
  final bool canUpload;
  final bool canManage;
  final bool canDelete;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => ArchiveListCubit(context.read<ArchiveRepository>(), context.read<NoticeCubit>()),
        child: _ArchiveListView(screen: this),
      );
}

class _ArchiveListView extends StatefulWidget {
  const _ArchiveListView({required this.screen});
  final ArchiveScreen screen;
  @override
  State<_ArchiveListView> createState() => _ArchiveListViewState();
}

class _ArchiveListViewState extends State<_ArchiveListView> {
  final _q = TextEditingController();
  final _type = TextEditingController();
  String? _site;
  String? _dateFrom;
  String? _dateTo;
  bool _mine = false;
  bool? _hasFiles;
  String? _sort;
  bool _filtersOpen = false;
  ArchiveScreen get w => widget.screen;

  void _search() => context.read<ArchiveListCubit>().search(ArchiveQuery(
        text: _q.text,
        siteId: _site,
        type: _type.text.trim().isEmpty ? null : _type.text.trim(),
        dateFrom: _dateFrom,
        dateTo: _dateTo,
        mine: _mine,
        hasFiles: _hasFiles,
        sort: _sort,
      ));

  Future<void> _pickDate(bool isFrom) async {
    final picked = await showDatePicker(context: context, initialDate: DateTime.now(), firstDate: DateTime(2000), lastDate: DateTime(2100));
    if (picked == null || !mounted) return;
    final iso = '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    setState(() => isFrom ? _dateFrom = iso : _dateTo = iso);
    _search();
  }

  Future<void> _addItem() async {
    final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Palette.surface, builder: (_) => _AddSheet(sites: w.sites));
    if (ok == true && mounted) context.read<ArchiveListCubit>().refresh();
  }

  Future<void> _bulk() async {
    final ok = await showModalBottomSheet<String>(context: context, isScrollControlled: true, backgroundColor: Palette.surface, builder: (_) => _BulkSheet(sites: w.sites));
    if (ok != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(ok)));
      context.read<ArchiveListCubit>().refresh();
    }
  }

  Future<void> _policy() async {
    final t = context.read<LocaleCubit>().state;
    final cubit = context.read<ArchiveListCubit>();
    final days = await cubit.readPolicy();
    if (days == null || !mounted) return;
    final ctl = TextEditingController(text: '$days');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('archive.ruleTitle')),
        content: SingleChildScrollView(child: FlowField(label: t('archive.ruleLabel'), controller: ctl, hint: t('archive.ruleHint'), keyboard: TextInputType.number)),
        actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))), FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('save')))],
      ),
    );
    if (ok != true) return;
    await cubit.savePolicy(ctl.text);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop())),
      body: BlocBuilder<ArchiveListCubit, ResourceState<JsonMap>>(
        builder: (context, state) {
          final items = state is ResourceLoaded<JsonMap> ? state.data.list('items') : const <JsonMap>[];
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('archive.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('archive.subtitle'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            FlowField(label: t('searchPlain'), controller: _q, rtlAware: true, hint: t(w.crossSearch ? 'archive.searchPlaceholderCross' : 'archive.searchPlaceholder'), onSubmitted: (_) => _search()),
            // The extra filters stay folded away until asked for, the way the documents list
            // folds its own: spread out, they pushed the records and the actions below the
            // fold on a phone, so the archive opened on a form instead of its papers.
            Padding(
              padding: const EdgeInsets.only(bottom: Tk.s4),
              child: Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
                OutlinedButton.icon(
                  onPressed: () => setState(() => _filtersOpen = !_filtersOpen),
                  icon: const Icon(LucideIcons.slidersHorizontal, size: 16),
                  label: Text(t('documents.moreFilters')),
                ),
                OutlinedButton(
                  onPressed: () => Navigator.of(context).push(flowRoute((_) => const NavisionArchiveScreen())),
                  child: Text(t('archive.tabNavision')),
                ),
              ]),
            ),
            if (_filtersOpen) ...[
              FlowField(label: t('archive.navType'), controller: _type, rtlAware: true, hint: t('archive.typePlaceholder'), onSubmitted: (_) => _search()),
              Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
                OutlinedButton(onPressed: () => _pickDate(true), child: Text('${t('archive.dateFrom')}${_dateFrom == null ? '' : ' $_dateFrom'}')),
                OutlinedButton(onPressed: () => _pickDate(false), child: Text('${t('archive.dateTo')}${_dateTo == null ? '' : ' $_dateTo'}')),
                FilterChip(
                  label: Text(t('archive.mineOnly')),
                  selected: _mine,
                  onSelected: (v) {
                    setState(() => _mine = v);
                    _search();
                  },
                ),
                FilterChip(
                  label: Text(t('archive.hasFiles')),
                  selected: _hasFiles == true,
                  onSelected: (v) {
                    setState(() => _hasFiles = v ? true : null);
                    _search();
                  },
                ),
                FilterChip(
                  label: Text(t('archive.noFiles')),
                  selected: _hasFiles == false,
                  onSelected: (v) {
                    setState(() => _hasFiles = v ? false : null);
                    _search();
                  },
                ),
              ]),
              DropdownButton<String?>(
                isExpanded: true,
                value: _sort,
                hint: Text(t('archive.sort')),
                items: [
                  DropdownMenuItem(value: null, child: Text(t('archive.sortDocDate'))),
                  DropdownMenuItem(value: 'created', child: Text(t('archive.sortCreated'))),
                  DropdownMenuItem(value: 'title', child: Text(t('archive.sortTitle'))),
                ],
                onChanged: (v) {
                  setState(() => _sort = v);
                  _search();
                },
              ),
            ],
            if (w.sites.length > 1) Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: DropdownButton<String?>(
              isExpanded: true,
              value: _site,
              hint: Text(t('factory')),
              items: [DropdownMenuItem(value: null, child: Text(t('allFactories'))), for (final si in w.sites) DropdownMenuItem(value: '${si['id']}', child: Text('${si['code'] ?? si['nameEn']}'))],
              onChanged: (v) { _site = v; _search(); },
            )),
            const SizedBox(height: Tk.s4),
            if (w.canUpload || w.canManage) Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: Wrap(spacing: Tk.s2, children: [
              if (w.canUpload) FilledButton(onPressed: _addItem, child: Text(t('archive.add'))),
              if (w.canUpload) OutlinedButton(onPressed: _bulk, child: Text(t('archive.bulk'))),
              if (w.canManage) OutlinedButton(onPressed: _policy, child: Text(t('archive.ruleButton'))),
            ])),
            if (state is ResourceLoading<JsonMap>) const FlowCard(child: Center(child: FlowLoading(size: 64)))
            else if (state is ResourceFailed<JsonMap>) FlowCard(child: Text(state.failure.sentence(t), style: flowText(Tk.tSm, color: Palette.muted)))
            else if (items.isEmpty) FlowEmpty(_q.text.trim().isEmpty ? t('archive.empty') : t('archive.noResults'))
            else
              for (final r in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: FlowCard(
                    onTap: () => Navigator.of(context).push(flowRoute((_) => ArchiveItemScreen(id: '${r['id']}', onOpenDoc: w.onOpenDoc, canUpload: w.canUpload, canDelete: w.canDelete))),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Expanded(child: Text('${r['title']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tMd, w: FontWeight.w600))),
                        FlowBadge('${r['typeCode']}', tone: Tone.neutral),
                      ]),
                      const SizedBox(height: Tk.s1),
                      Text('${r['docDate']} · ${r['siteCode']}${r['referenceNo'] == null ? '' : ' · ${r['referenceNo']}'}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.subtle)),
                      const SizedBox(height: Tk.s1),
                      Text('${t('archive.files')}: ${r['fileCount']}', style: flowText(Tk.tXs, color: Palette.muted)),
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
class ArchiveItemScreen extends StatelessWidget {
  const ArchiveItemScreen({super.key, required this.id, required this.onOpenDoc, this.canUpload = false, this.canDelete = false});
  final String id;
  final void Function(String id) onOpenDoc;
  final bool canUpload;
  final bool canDelete;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => ArchiveItemCubit(context.read<ArchiveRepository>(), context.read<NoticeCubit>(), id),
        child: _ArchiveItemView(screen: this),
      );
}

class _ArchiveItemView extends StatelessWidget {
  const _ArchiveItemView({required this.screen});
  final ArchiveItemScreen screen;
  ArchiveItemScreen get w => screen;

  Future<void> _upload(BuildContext context) async {
    final cubit = context.read<ArchiveItemCubit>();
    fp.PlatformFile? f;
    try {
      f = await fp.FilePicker.pickFile();
    } catch (_) {
      return;
    }
    if (f == null) return;
    await cubit.upload(f.name, await f.readAsBytes());
  }

  Future<void> _download(BuildContext context, JsonMap f) async {
    final bytes = await context.read<ArchiveItemCubit>().download('${f['id']}');
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(fileName: '${f['fileName']}', bytes: Uint8List.fromList(bytes));
    } catch (_) {
      // No save dialog on this platform; the bytes were still fetched.
    }
  }

  Future<void> _link(BuildContext context) async {
    final t = context.read<LocaleCubit>().state;
    final cubit = context.read<ArchiveItemCubit>();
    final ctl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('archive.link')),
        content: SingleChildScrollView(child: FlowField(label: t('archive.linkPlaceholder'), controller: ctl, hint: 'CDV-F1-2026-00001')),
        actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))), FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('archive.link')))],
      ),
    );
    if (ok != true || ctl.text.trim().isEmpty) return;
    await cubit.link(ctl.text.trim());
  }

  Future<void> _delete(BuildContext context) async {
    final t = context.read<LocaleCubit>().state;
    final cubit = context.read<ArchiveItemCubit>();
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('delete')),
        content: SingleChildScrollView(child: Text(t('archive.deleteConfirm'))),
        actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))), FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('confirm')))],
      ),
    );
    if (ok != true) return;
    if (await cubit.delete() && context.mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<ArchiveItemCubit>();
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop()), actions: [
        if (w.canDelete) RoundIconButton(icon: LucideIcons.trash2, tooltip: t('delete'), onPressed: () => _delete(context)),
      ]),
      body: BlocBuilder<ArchiveItemCubit, ResourceState<JsonMap>>(
        builder: (context, state) {
          if (state is ResourceLoading<JsonMap>) return const Padding(padding: EdgeInsets.all(Tk.s4), child: FlowCard(child: Center(child: FlowLoading(size: 64))));
          if (state is ResourceFailed<JsonMap>) return Center(child: Text(state.failure.sentence(t), style: flowText(Tk.tSm, color: Palette.muted)));
          final data = (state as ResourceLoaded<JsonMap>).data;
          final item = data['item'] as JsonMap;
          final files = data.list('files');
          final links = data.list('links');
          Widget row(String k, String v) => Padding(
                padding: const EdgeInsets.only(bottom: Tk.s2),
                child: LayoutBuilder(builder: (context, box) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      SizedBox(width: (box.maxWidth * 0.38).clamp(72.0, 150.0), child: Text(k, style: flowText(Tk.tXs, color: Palette.muted))),
                      const SizedBox(width: Tk.s2),
                      Expanded(child: Text(v, style: flowText(Tk.tSm))),
                    ])),
              );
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
                if (w.canUpload) TextButton(onPressed: () => _upload(context), child: Text(t('archive.uploadMore'))),
              ]),
              const SizedBox(height: Tk.s2),
              if (files.isEmpty) Text('-', style: flowText(Tk.tSm, color: Palette.muted)),
              for (final f in files) Padding(padding: const EdgeInsets.only(bottom: Tk.s2), child: Row(children: [
                Icon(LucideIcons.paperclip, size: 16, color: Palette.muted),
                const SizedBox(width: Tk.s2),
                Expanded(child: Text('${f['fileName']}', maxLines: 1, overflow: TextOverflow.ellipsis, textDirection: TextDirection.ltr, style: flowText(Tk.tSm))),
                if (f['byteSize'] case final num bytes) Text(fileSize(bytes.toInt()), textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.muted)),
                IconButton(icon: const Icon(LucideIcons.download, size: 18), tooltip: t('download'), onPressed: () => _download(context, f)),
              ])),
            ])),
            const SizedBox(height: Tk.s3),
            FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Expanded(child: Text(t('archive.linkedDocs'), style: flowText(Tk.tMd, w: FontWeight.w600))),
                if (w.canUpload) TextButton(onPressed: () => _link(context), child: Text(t('archive.link'))),
              ]),
              const SizedBox(height: Tk.s2),
              if (links.isEmpty) Text(t('archive.noLinks'), style: flowText(Tk.tSm, color: Palette.muted)),
              for (final l in links) Row(children: [
                Expanded(child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => w.onOpenDoc('${l['documentId']}'),
                  child: Padding(padding: const EdgeInsets.symmetric(vertical: Tk.s2), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('${l['number'] ?? '-'}', textDirection: TextDirection.ltr, style: flowText(Tk.tSm, w: FontWeight.w600)),
                    Text('${l['summary'] ?? ''}', maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tXs, color: Palette.muted)),
                  ])),
                )),
                if (w.canUpload) IconButton(icon: const Icon(LucideIcons.unlink, size: 18), tooltip: t('archive.unlink'), onPressed: () => cubit.unlink('${l['documentId']}')),
              ]),
            ])),
          ]);
        },
      ),
    );
  }
}


/// Calendar day picker shared by both sheets.
Future<DateTime?> _pickDay(BuildContext context) => showDatePicker(context: context, initialDate: DateTime.now(), firstDate: DateTime(1900), lastDate: DateTime(2100));

/// New archive record: factory, type code, title, optional reference and date, notes.
class _AddSheet extends StatelessWidget {
  const _AddSheet({required this.sites});
  final List<Map<String, dynamic>> sites;
  @override
  Widget build(BuildContext context) => BlocProvider(create: (context) => AddArchiveCubit(context.read<ArchiveRepository>(), context.read<NoticeCubit>()), child: _AddForm(sites: sites));
}

class _AddForm extends StatefulWidget {
  const _AddForm({required this.sites});
  final List<Map<String, dynamic>> sites;
  @override
  State<_AddForm> createState() => _AddFormState();
}

class _AddFormState extends State<_AddForm> {
  final _type = TextEditingController(), _title = TextEditingController(), _ref = TextEditingController(), _notes = TextEditingController();
  String? _site;
  DateTime? _date;

  bool get _valid => (_site != null || widget.sites.isEmpty) && _type.text.trim().isNotEmpty && _title.text.trim().isNotEmpty && _date != null;

  Future<void> _save() async {
    final ok = await context.read<AddArchiveCubit>().save(siteId: _site ?? '${widget.sites.first['id']}', typeCode: _type.text, title: _title.text, reference: _ref.text, date: _date!, notes: _notes.text);
    if (ok && mounted) Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final busy = context.watch<AddArchiveCubit>().state.busy;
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
          OutlinedButton(onPressed: () async { final d = await _pickDay(context); if (d != null) setState(() => _date = d); }, child: Text('${t('archive.docDate')}: ${_date == null ? '-' : formatDate(_date!, isAr: t.isAr)}')),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('archive.notes'), controller: _notes, rtlAware: true),
          const SizedBox(height: Tk.s4),
          Wrap(alignment: WrapAlignment.spaceBetween, spacing: Tk.s2, runSpacing: Tk.s2, children: [
            TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
            FilledButton(onPressed: _valid && !busy ? _save : null, child: Text(t('archive.add'))),
          ]),
        ]),
      ),
    );
  }
}

/// Bulk import: one archive (zip) of legacy files with the factory, type code and date the web form asks for.
class _BulkSheet extends StatelessWidget {
  const _BulkSheet({required this.sites});
  final List<Map<String, dynamic>> sites;
  @override
  Widget build(BuildContext context) => BlocProvider(create: (context) => BulkArchiveCubit(context.read<ArchiveRepository>(), context.read<NoticeCubit>()), child: _BulkForm(sites: sites));
}

class _BulkForm extends StatefulWidget {
  const _BulkForm({required this.sites});
  final List<Map<String, dynamic>> sites;
  @override
  State<_BulkForm> createState() => _BulkFormState();
}

class _BulkFormState extends State<_BulkForm> {
  final _type = TextEditingController();
  String? _site;
  DateTime? _date;
  fp.PlatformFile? _file;

  bool get _valid => (_site != null || widget.sites.isEmpty) && _type.text.trim().isNotEmpty && _date != null && _file != null;

  Future<void> _pick() async {
    try {
      final f = await fp.FilePicker.pickFile();
      if (f != null && mounted) setState(() => _file = f);
    } catch (_) {}
  }

  Future<void> _run() async {
    final t = context.read<LocaleCubit>().state;
    final r = await context.read<BulkArchiveCubit>().run(siteId: _site ?? '${widget.sites.first['id']}', typeCode: _type.text, date: _date!, filename: _file!.name, bytes: await _file!.readAsBytes());
    if (r != null && mounted) {
      Navigator.of(context).pop(t('archive.importSummary').replaceAll('{created}', '${r['created'] ?? 0}').replaceAll('{duplicates}', '${r['duplicates'] ?? 0}').replaceAll('{failed}', '${r['failed'] ?? 0}'));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final busy = context.watch<BulkArchiveCubit>().state.busy;
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t('archive.bulk'), style: flowText(Tk.tLg, w: FontWeight.w600)),
          const SizedBox(height: Tk.s2),
          Text(t('archive.bulkHint'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5)),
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
          OutlinedButton(onPressed: () async { final d = await _pickDay(context); if (d != null) setState(() => _date = d); }, child: Text('${t('archive.docDate')}: ${_date == null ? '-' : formatDate(_date!, isAr: t.isAr)}')),
          const SizedBox(height: Tk.s3),
          OutlinedButton(onPressed: _pick, child: Text(_file == null ? t('archive.bulk') : _file!.name)),
          const SizedBox(height: Tk.s4),
          Wrap(alignment: WrapAlignment.spaceBetween, spacing: Tk.s2, runSpacing: Tk.s2, children: [
            TextButton(onPressed: () => Navigator.of(context).pop(null), child: Text(t('cancel'))),
            FilledButton(onPressed: _valid && !busy ? _run : null, child: Text(t('archive.bulk'))),
          ]),
        ]),
      ),
    );
  }
}
