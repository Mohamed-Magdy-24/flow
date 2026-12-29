import 'package:file_picker/file_picker.dart' as fp;
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_sheet_state.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/bulk_archive_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_sheet_fields.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Bulk import: one zip of legacy files, as the web form asks for.
class BulkArchiveSheet extends StatelessWidget {
  const BulkArchiveSheet({super.key, required this.sites});

  final List<ArchiveSiteDto> sites;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => BulkArchiveCubit(
      context.read<ArchiveRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: BulkArchiveForm(sites: sites),
  );
}

class BulkArchiveForm extends StatefulWidget {
  const BulkArchiveForm({super.key, required this.sites});

  final List<ArchiveSiteDto> sites;

  @override
  State<BulkArchiveForm> createState() => _BulkArchiveFormState();
}

class _BulkArchiveFormState extends State<BulkArchiveForm> {
  final _type = TextEditingController();
  String? _site;
  DateTime? _date;
  fp.PlatformFile? _file;

  bool get _valid =>
      (_site != null || widget.sites.isEmpty) &&
      _type.text.trim().isNotEmpty &&
      _date != null &&
      _file != null;

  @override
  void dispose() {
    _type.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return BlocSelector<BulkArchiveCubit, ArchiveSheetState, bool>(
      selector: (state) => state.busy,
      builder: (context, busy) => BulkArchiveFormBody(
        strings: strings,
        sites: widget.sites,
        siteId: _site,
        date: _date,
        fileName: _file?.name,
        typeController: _type,
        canRun: _valid && !busy,
        onSiteChanged: (value) => setState(() => _site = value),
        onDatePicked: (date) => setState(() => _date = date),
        onChanged: () => setState(() {}),
        onPickFile: _pick,
        onCancel: () => FlowPop.safePop<Object?>(context, null),
        onRun: _run,
      ),
    );
  }

  Future<void> _pick() async {
    try {
      final file = await fp.FilePicker.pickFile();
      if (file != null && mounted) setState(() => _file = file);
    } catch (e, st) {
      FlowErrorLog.swallowed('archive', e, st);
    }
  }

  Future<void> _run() async {
    final strings = context.read<LocaleCubit>().state;
    final result = await context.read<BulkArchiveCubit>().run(
      siteId: _site ?? widget.sites.first.id,
      typeCode: _type.text,
      date: _date!,
      filename: _file!.name,
      bytes: await _file!.readAsBytes(),
    );
    if (result != null && mounted) {
      FlowPop.safePop<Object?>(context, result.sentence(strings));
    }
  }
}

class BulkArchiveFormBody extends StatelessWidget {
  const BulkArchiveFormBody({
    super.key,
    required this.strings,
    required this.sites,
    required this.siteId,
    required this.date,
    required this.fileName,
    required this.typeController,
    required this.canRun,
    required this.onSiteChanged,
    required this.onDatePicked,
    required this.onChanged,
    required this.onPickFile,
    required this.onCancel,
    required this.onRun,
  });

  final Strings strings;
  final List<ArchiveSiteDto> sites;
  final String? siteId;
  final DateTime? date;
  final String? fileName;
  final TextEditingController typeController;
  final bool canRun;
  final ValueChanged<String?> onSiteChanged;
  final void Function(DateTime date) onDatePicked;
  final VoidCallback onChanged;
  final VoidCallback onPickFile;
  final VoidCallback onCancel;
  final VoidCallback onRun;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Tk.s4,
        Tk.s4,
        Tk.s4,
        MediaQuery.of(context).viewInsets.bottom + Tk.s4,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              t('archive.bulk'),
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s2),
            Text(
              t('archive.bulkHint'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
            ),
            const SizedBox(height: Tk.s3),
            ArchiveSheetSitePicker(
              strings: t,
              sites: sites,
              siteId: siteId,
              onChanged: onSiteChanged,
            ),
            FlowField(
              label: t('type'),
              required: true,
              controller: typeController,
              onChanged: (_) => onChanged(),
            ),
            const SizedBox(height: Tk.s3),
            ArchiveSheetDateButton(
              strings: t,
              date: date,
              onPicked: onDatePicked,
            ),
            const SizedBox(height: Tk.s3),
            OutlinedButton(
              onPressed: onPickFile,
              child: Text(fileName ?? t('archive.bulk')),
            ),
            const SizedBox(height: Tk.s4),
            ArchiveSheetButtons(
              strings: t,
              actionLabel: t('archive.bulk'),
              onCancel: onCancel,
              onAction: canRun ? onRun : null,
            ),
          ],
        ),
      ),
    );
  }
}
