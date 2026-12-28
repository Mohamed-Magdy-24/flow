import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/add_archive_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_sheet_state.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/add_archive_form_body.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// New archive record: factory, type code, title, optional reference
/// and date, notes.
class AddArchiveSheet extends StatelessWidget {
  const AddArchiveSheet({super.key, required this.sites});

  final List<ArchiveSiteDto> sites;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => AddArchiveCubit(
      context.read<ArchiveRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: AddArchiveForm(sites: sites),
  );
}

/// The new-record form. This state owns the typed values.
class AddArchiveForm extends StatefulWidget {
  const AddArchiveForm({super.key, required this.sites});

  final List<ArchiveSiteDto> sites;

  @override
  State<AddArchiveForm> createState() => _AddArchiveFormState();
}

class _AddArchiveFormState extends State<AddArchiveForm> {
  final _type = TextEditingController();
  final _title = TextEditingController();
  final _reference = TextEditingController();
  final _notes = TextEditingController();
  String? _site;
  DateTime? _date;

  bool get _valid =>
      (_site != null || widget.sites.isEmpty) &&
      _type.text.trim().isNotEmpty &&
      _title.text.trim().isNotEmpty &&
      _date != null;

  @override
  void dispose() {
    _type.dispose();
    _title.dispose();
    _reference.dispose();
    _notes.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return BlocSelector<AddArchiveCubit, ArchiveSheetState, bool>(
      selector: (state) => state.busy,
      builder: (context, busy) => AddArchiveFormBody(
        strings: strings,
        sites: widget.sites,
        siteId: _site,
        date: _date,
        typeController: _type,
        titleController: _title,
        referenceController: _reference,
        notesController: _notes,
        canSave: _valid && !busy,
        onSiteChanged: (value) => setState(() => _site = value),
        onDatePicked: (date) => setState(() => _date = date),
        onChanged: () => setState(() {}),
        onCancel: () => FlowPop.safePop<Object?>(context, false),
        onSave: _save,
      ),
    );
  }

  Future<void> _save() async {
    final ok = await context.read<AddArchiveCubit>().save(
      siteId: _site ?? widget.sites.first.id,
      typeCode: _type.text,
      title: _title.text,
      reference: _reference.text,
      date: _date!,
      notes: _notes.text,
    );
    if (ok && mounted) FlowPop.safePop<Object?>(context, true);
  }
}
