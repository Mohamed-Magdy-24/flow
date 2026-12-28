import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_list_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/add_archive_sheet.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_list_body.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_screen.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/bulk_archive_sheet.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The archive list page. This state owns the search text and the
/// filter choices; the records come from the cubit.
class ArchiveListView extends StatefulWidget {
  const ArchiveListView({super.key, required this.screen});

  final ArchiveScreen screen;

  @override
  State<ArchiveListView> createState() => _ArchiveListViewState();
}

class _ArchiveListViewState extends State<ArchiveListView> {
  final _query = TextEditingController();
  final _type = TextEditingController();
  String? _site;
  String? _dateFrom;
  String? _dateTo;
  bool _mine = false;
  bool? _hasFiles;
  String? _sort;
  bool _filtersOpen = false;

  ArchiveScreen get _screen => widget.screen;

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
          onPressed: () => FlowPop.safePop<Object?>(context),
        ),
      ),
      body:
          BlocSelector<
            ArchiveListCubit,
            ResourceState<List<ArchiveRecordDto>>,
            ResourceState<List<ArchiveRecordDto>>
          >(
            selector: (state) => state,
            builder: (context, state) => ArchiveListBody(
              strings: strings,
              screen: _screen,
              state: state,
              queryController: _query,
              typeController: _type,
              siteId: _site,
              dateFrom: _dateFrom,
              dateTo: _dateTo,
              mine: _mine,
              hasFiles: _hasFiles,
              sort: _sort,
              filtersOpen: _filtersOpen,
              onSearch: _search,
              onToggleFilters: () =>
                  setState(() => _filtersOpen = !_filtersOpen),
              onPickDate: _pickDate,
              onMineChanged: (value) {
                setState(() => _mine = value);
                _search();
              },
              onHasFilesChanged: (value) {
                setState(() => _hasFiles = value);
                _search();
              },
              onSortChanged: (value) {
                setState(() => _sort = value);
                _search();
              },
              onSiteChanged: (value) {
                _site = value;
                _search();
              },
              onAdd: _addItem,
              onBulk: _bulk,
              onPolicy: _policy,
            ),
          ),
    );
  }

  void _search() => context.read<ArchiveListCubit>().search(
    ArchiveQuery(
      text: _query.text,
      siteId: _site,
      type: _type.text.trim().isEmpty ? null : _type.text.trim(),
      dateFrom: _dateFrom,
      dateTo: _dateTo,
      mine: _mine,
      hasFiles: _hasFiles,
      sort: _sort,
    ),
  );

  Future<void> _pickDate(bool isFrom) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked == null || !mounted) return;
    setState(
      () => isFrom ? _dateFrom = isoDate(picked) : _dateTo = isoDate(picked),
    );
    _search();
  }

  Future<void> _addItem() async {
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => AddArchiveSheet(sites: _screen.sites),
    );
    if (ok == true && mounted) context.read<ArchiveListCubit>().refresh();
  }

  Future<void> _bulk() async {
    final ok = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => BulkArchiveSheet(sites: _screen.sites),
    );
    if (ok != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(ok)));
      context.read<ArchiveListCubit>().refresh();
    }
  }

  Future<void> _policy() async {
    final strings = context.read<LocaleCubit>().state;
    final cubit = context.read<ArchiveListCubit>();
    final days = await cubit.readPolicy();
    if (days == null || !mounted) return;
    final controller = TextEditingController(text: '$days');
    final ok = await showDialog<bool>(
      context: context,
      builder: (dialogContext) =>
          ArchivePolicyDialog(strings: strings, controller: controller),
    );
    if (ok != true) return;
    await cubit.savePolicy(controller.text);
  }
}
