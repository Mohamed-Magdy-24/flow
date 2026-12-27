import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_archive_screen_widgets/navision_archive_body.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The Navision archive: papers read live from NAV through the
/// reader's own connection (or one shared with them), so NAV decides
/// what the account sees. Nothing is copied into Flow.
class NavisionArchiveScreen extends StatefulWidget {
  const NavisionArchiveScreen({super.key});

  @override
  State<NavisionArchiveScreen> createState() => _NavisionArchiveScreenState();
}

class _NavisionArchiveScreenState extends State<NavisionArchiveScreen> {
  final _query = TextEditingController();
  final _type = TextEditingController();
  List<NavisionSourceDto> _sources = const [];
  NavisionSourceDto? _selected;
  List<NavisionPaperDto> _papers = const [];
  bool _loaded = false;
  bool _truncated = false;
  String? _from;
  String? _to;

  @override
  void initState() {
    super.initState();
    _loadSources();
  }

  @override
  void dispose() {
    _query.dispose();
    _type.dispose();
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
      body: NavisionArchiveBody(
        strings: strings,
        sources: _sources,
        selected: _selected,
        papers: _papers,
        loaded: _loaded,
        truncated: _truncated,
        from: _from,
        to: _to,
        queryController: _query,
        typeController: _type,
        onSourceChanged: (source) {
          setState(() => _selected = source);
          _loadPapers();
        },
        onSearch: _loadPapers,
        onPickDate: _pickDate,
      ),
    );
  }

  Future<void> _loadSources() async {
    try {
      final result = await context.read<ArchiveRepository>().navSources();
      if (!mounted) return;
      setState(() {
        _sources = [
          for (final source in result.list('items'))
            NavisionSourceDto.fromPayload(source),
        ];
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
        source.integrationId,
        source.sourceId,
        query: _query.text.trim().isEmpty ? null : _query.text.trim(),
        type: _type.text.trim().isEmpty ? null : _type.text.trim(),
        from: _from,
        to: _to,
      );
      if (!mounted) return;
      final papers = NavisionPapersDto.fromPayload(result);
      setState(() {
        _papers = papers.papers;
        _truncated = papers.truncated;
        _loaded = true;
      });
    } catch (e) {
      if (mounted) context.read<NoticeCubit>().fail(e);
    }
  }

  Future<void> _pickDate(bool isFrom) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked == null || !mounted) return;
    setState(() => isFrom ? _from = isoDate(picked) : _to = isoDate(picked));
    await _loadPapers();
  }
}
