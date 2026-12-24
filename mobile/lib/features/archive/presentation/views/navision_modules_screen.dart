import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';

/// The Navision modules mirror: published record sets this person may open
/// through their own NAV sign-in, read live and written straight back. Only
/// permitted modules appear; NAV decides what the signed-in NAV user may
/// change. No NAV push exists, so the screen re-reads every few seconds.
class NavisionModulesScreen extends StatefulWidget {
  const NavisionModulesScreen({super.key});
  @override
  State<NavisionModulesScreen> createState() => _NavisionModulesScreenState();
}

class _NavisionModulesScreenState extends State<NavisionModulesScreen> {
  final _q = TextEditingController();
  List<JsonMap> _modules = const [];
  JsonMap? _selected;
  List<JsonMap> _records = const [];
  bool _loaded = false;
  bool _writable = false;
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    _loadModules();
    _poll = Timer.periodic(const Duration(seconds: 5), (_) => _loadRecords(silent: true));
  }

  @override
  void dispose() {
    _poll?.cancel();
    _q.dispose();
    super.dispose();
  }

  Future<void> _loadModules() async {
    try {
      final result = await context.read<ArchiveRepository>().navModules();
      if (!mounted) return;
      setState(() {
        _modules = result.list('items');
        _selected = _modules.isEmpty ? null : _modules.first;
        if (_modules.isEmpty) _loaded = true;
      });
      await _loadRecords();
    } catch (e) {
      if (mounted) context.read<NoticeCubit>().fail(e);
    }
  }

  Future<void> _loadRecords({bool silent = false}) async {
    final module = _selected;
    if (module == null) return;
    try {
      final result = await context.read<ArchiveRepository>().navModuleRecords(
            '${module['integrationId']}',
            '${module['sourceId']}',
            query: _q.text.trim().isEmpty ? null : _q.text.trim(),
          );
      if (!mounted) return;
      setState(() {
        _records = result.list('items');
        _writable = result['writable'] == true;
        _loaded = true;
      });
    } catch (e) {
      if (!silent && mounted) context.read<NoticeCubit>().fail(e);
    }
  }

  Future<void> _write(Map<String, dynamic> body) async {
    final module = _selected;
    if (module == null) return;
    try {
      await context.read<ArchiveRepository>().navModuleWrite('${module['integrationId']}', '${module['sourceId']}', body);
      await _loadRecords();
    } catch (e) {
      if (mounted) context.read<NoticeCubit>().fail(e);
    }
  }

  Future<void> _edit(String key, Map<String, dynamic> fields) async {
    final t = context.read<LocaleCubit>().state;
    final controllers = {for (final e in fields.entries) e.key: TextEditingController(text: '${e.value}')};
    final saved = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(key.isEmpty ? t('archiveAdd') : Strings.ltr(key)),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            for (final e in controllers.entries) FlowField(label: e.key, controller: e.value, rtlAware: true),
          ]),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: Text(t('cancel'))),
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(true), child: Text(t('save'))),
        ],
      ),
    );
    if (saved == true) {
      await _write({
        'action': key.isEmpty ? 'create' : 'update',
        if (key.isNotEmpty) 'key': key,
        'values': {for (final e in controllers.entries) if (e.value.text.isNotEmpty) e.key: e.value.text},
      });
    }
    for (final c in controllers.values) {
      c.dispose();
    }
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
        if (_modules.isEmpty && _loaded)
          FlowEmpty(t('archive.navNoSources'))
        else if (_modules.isEmpty)
          const FlowCard(child: Center(child: FlowLoading(size: 64)))
        else ...[
          DropdownButton<JsonMap>(
            isExpanded: true,
            value: _selected,
            items: [
              for (final m in _modules)
                DropdownMenuItem(value: m, child: Text('${m['name']} · ${m['entitySet']}', overflow: TextOverflow.ellipsis)),
            ],
            onChanged: (v) {
              setState(() => _selected = v);
              _loadRecords();
            },
          ),
          FlowField(label: t('searchPlain'), controller: _q, rtlAware: true, onSubmitted: (_) => _loadRecords()),
          if (_writable)
            OutlinedButton(
              onPressed: () => _edit('', _records.isEmpty ? const {} : Map<String, dynamic>.from((_records.first['fields'] as Map).map((k, v) => MapEntry('$k', '')))),
              child: Text(t('archiveAdd')),
            ),
          const SizedBox(height: Tk.s3),
          for (final r in _records)
            FlowCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(Strings.ltr('${r['key']}'), style: flowText(Tk.tSm, w: FontWeight.w600)),
                for (final e in (r['fields'] as Map).entries.take(6))
                  Text('${e.key}: ${e.value}', style: flowText(Tk.tSm, color: Palette.muted), maxLines: 2, overflow: TextOverflow.ellipsis),
                if (_writable)
                  Row(children: [
                    TextButton(onPressed: () => _edit('${r['key']}', Map<String, dynamic>.from(r['fields'] as Map)), child: Text(t('commonEdit'))),
                    TextButton(onPressed: () => _write({'action': 'delete', 'key': '${r['key']}'}), child: Text(t('delete'))),
                  ]),
              ]),
            ),
        ],
      ]),
    );
  }
}
