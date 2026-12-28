import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/shell/domain/entities/document_filter_params.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet_widgets/filter_controllers.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet_widgets/filters_sheet_body.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet_widgets/share_filter_sheet.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// What the sheet reads from the shell state.
typedef _FiltersSheetSlice = ({
  List<ShellPersonDto> directory,
  List<ShellSavedFilterDto> savedFilters,
  List<ShellSiteDto> sites,
});

/// The filter sheet itself; this state owns the typed values.
class DocumentFiltersSheet extends StatefulWidget {
  const DocumentFiltersSheet({super.key});

  @override
  State<DocumentFiltersSheet> createState() => _DocumentFiltersSheetState();
}

class _DocumentFiltersSheetState extends State<DocumentFiltersSheet> {
  final _controllers = ShellFilterControllers();
  String _creatorId = '';
  String _handlerId = '';
  String _siteId = '';

  ShellCubit get _cubit => context.read<ShellCubit>();

  @override
  void initState() {
    super.initState();
    final state = _cubit.state;
    _controllers.loadFrom(state);
    _creatorId = state.filterValue('creatorId');
    _handlerId = state.filterValue('handlerId');
    _siteId = state.filterValue('siteId');
  }

  @override
  void dispose() {
    _controllers.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return BlocSelector<ShellCubit, ShellState, _FiltersSheetSlice>(
      selector: (state) => (
        directory: state.directory,
        savedFilters: state.savedFilters,
        sites: state.sites,
      ),
      builder: (context, slice) => FiltersSheetBody(
        strings: strings,
        controllers: _controllers,
        people: slice.directory,
        sites: slice.sites,
        savedFilters: slice.savedFilters,
        creatorId: _creatorId,
        handlerId: _handlerId,
        siteId: _siteId,
        onCreatorChanged: (value) => setState(() => _creatorId = value),
        onHandlerChanged: (value) => setState(() => _handlerId = value),
        onSiteChanged: (value) => setState(() => _siteId = value),
        onApply: _apply,
        onClear: _clear,
        onSave: () => _saveCurrent(strings),
        onApplySaved: _applySaved,
        onRenameSaved: (saved) => _rename(strings, saved),
        onUpdateSaved: (saved) => _updateSaved(strings, saved),
        onShareSaved: (saved) => _share(strings, saved),
        onDeleteSaved: (saved) => _deleteSaved(strings, saved),
      ),
    );
  }

  DocumentFilterParams _values() => _controllers.values(
    creatorId: _creatorId,
    handlerId: _handlerId,
    siteId: _siteId,
  );

  Future<void> _apply() => _closeAfter(_cubit.applyFilters(_values()));
  Future<void> _clear() => _closeAfter(_cubit.clearFilters());
  Future<void> _applySaved(ShellSavedFilterDto saved) =>
      _closeAfter(_cubit.applySavedFilter(saved));

  Future<void> _closeAfter(Future<void> job) async {
    await job;
    if (mounted) FlowPop.safePop<Object?>(context);
  }

  Future<void> _run(
    Strings strings,
    Future<void> Function() job, [
    String? doneKey,
  ]) async {
    try {
      await job();
      if (mounted && doneKey != null) gToast(context, strings(doneKey));
    } catch (e) {
      if (mounted) gToast(context, Failure.from(e).sentence(strings));
    }
  }

  Future<void> _saveCurrent(Strings strings) async {
    final result = await askFields(
      context,
      strings,
      icon: LucideIcons.bookmark,
      title: strings('documents.saveFilterTitle'),
      labels: [strings('documents.filterName')],
    );
    if (result == null || !mounted) return;
    await _cubit.applyFilters(_values());
    await _run(
      strings,
      () => _cubit.saveCurrentFilter(result.first),
      'documents.filterSaved',
    );
  }

  Future<void> _rename(Strings strings, ShellSavedFilterDto saved) async {
    final result = await askFields(
      context,
      strings,
      icon: LucideIcons.pencil,
      title: strings('documents.renameFilter'),
      labels: [strings('documents.filterName')],
    );
    if (result == null || !mounted) return;
    await _run(
      strings,
      () => _cubit.renameSavedFilter(saved.id, result.first),
      'documents.filterUpdated',
    );
  }

  Future<void> _updateSaved(Strings strings, ShellSavedFilterDto saved) => _run(
    strings,
    () => _cubit.updateSavedFilterToCurrent(saved.id),
    'documents.filterUpdated',
  );

  Future<void> _deleteSaved(Strings strings, ShellSavedFilterDto saved) => _run(
    strings,
    () => _cubit.deleteSavedFilter(saved.id),
    'documents.filterDeleted',
  );

  Future<void> _share(Strings strings, ShellSavedFilterDto saved) {
    final state = _cubit.state;
    return showShareFilterSheet(
      context,
      strings: strings,
      saved: saved,
      people: state.directory,
      roles: state.roles,
      sites: state.account.sites,
      onShare: (kind, target) => _run(
        strings,
        () => _cubit.shareSavedFilter(
          saved.id,
          ShellFilterShareRequestDto(kind: kind, target: target),
        ),
        'documents.filterShared',
      ),
      onUnshare: (shareId) => _run(
        strings,
        () => _cubit.unshareSavedFilter(saved.id, shareId),
        'documents.filterUnshared',
      ),
    );
  }
}
