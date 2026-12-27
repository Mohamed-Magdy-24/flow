import 'dart:async';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_record_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_modules_screen_widgets/navision_modules_body.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The Navision modules mirror: published record sets this person may
/// open through their own NAV sign-in, read live and written straight
/// back. Only permitted modules appear; NAV decides what the signed-in
/// NAV user may change. No NAV push exists, so the screen re-reads
/// every few seconds.
class NavisionModulesScreen extends StatefulWidget {
  const NavisionModulesScreen({super.key});

  @override
  State<NavisionModulesScreen> createState() => _NavisionModulesScreenState();
}

class _NavisionModulesScreenState extends State<NavisionModulesScreen> {
  final _query = TextEditingController();
  List<NavisionModuleDto> _modules = const [];
  NavisionModuleDto? _selected;
  List<NavisionRecordDto> _records = const [];
  bool _loaded = false;
  bool _writable = false;
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    _loadModules();
    _poll = Timer.periodic(
      const Duration(seconds: 5),
      (_) => _loadRecords(silent: true),
    );
  }

  @override
  void dispose() {
    _poll?.cancel();
    _query.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: strings.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: strings('back'),
          onPressed: () => context.safePop<Object?>(),
        ),
      ),
      body: NavisionModulesBody(
        strings: strings,
        modules: _modules,
        selected: _selected,
        records: _records,
        loaded: _loaded,
        writable: _writable,
        queryController: _query,
        onModuleChanged: (module) {
          setState(() => _selected = module);
          _loadRecords();
        },
        onSearch: _loadRecords,
        onEdit: _edit,
        onWrite: _write,
      ),
    );
  }

  Future<void> _loadModules() async {
    try {
      final result = await context.read<ArchiveRepository>().navModules();
      if (!mounted) return;
      setState(() {
        _modules = [
          for (final module in result.list('items'))
            NavisionModuleDto.fromPayload(module),
        ];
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
        module.integrationId,
        module.sourceId,
        query: _query.text.trim().isEmpty ? null : _query.text.trim(),
      );
      if (!mounted) return;
      final records = NavisionRecordsDto.fromPayload(result);
      setState(() {
        _records = records.records;
        _writable = records.writable;
        _loaded = true;
      });
    } catch (e) {
      if (!silent && mounted) context.read<NoticeCubit>().fail(e);
    }
  }

  Future<void> _write(NavisionWriteDto body) async {
    final module = _selected;
    if (module == null) return;
    try {
      await context.read<ArchiveRepository>().navModuleWrite(
        module.integrationId,
        module.sourceId,
        body.toPayload(),
      );
      await _loadRecords();
    } catch (e) {
      if (mounted) context.read<NoticeCubit>().fail(e);
    }
  }

  Future<void> _edit(String key, Map<String, String> fields) async {
    final strings = context.read<LocaleCubit>().state;
    final controllers = {
      for (final entry in fields.entries)
        entry.key: TextEditingController(text: entry.value),
    };
    final saved = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => NavisionRecordEditorDialog(
        strings: strings,
        recordKey: key,
        controllers: controllers,
      ),
    );
    if (saved == true) {
      await _write(
        NavisionWriteDto.save(key, {
          for (final entry in controllers.entries) entry.key: entry.value.text,
        }),
      );
    }
    for (final controller in controllers.values) {
      controller.dispose();
    }
  }
}
