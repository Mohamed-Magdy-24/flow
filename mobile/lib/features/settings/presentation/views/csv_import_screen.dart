import 'dart:convert';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/spreadsheet_import_file.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/csv_import_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/csv_import_screen_widgets/csv_import_controls.dart';
import 'package:flow_mobile/features/settings/presentation/views/csv_import_screen_widgets/report_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Spreadsheet/PDF import (#60): pick a CSV, Excel (.xlsx) or
/// text-layer PDF file or paste CSV, check it line by line, then
/// import the ready rows. Accounts
/// arrive disabled with no grants; papers arrive as the importer's own
/// drafts. Same server checks as the web screen.
class CsvImportScreen extends StatelessWidget {
  const CsvImportScreen({
    super.key,
    required this.canUsers,
    required this.canPapers,
  });

  final bool canUsers;
  final bool canPapers;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => CsvImportCubit(
      context.read<AdminRepository>(),
      context.read<NoticeCubit>(),
      canUsers: canUsers,
    ),
    child: CsvImportView(canUsers: canUsers, canPapers: canPapers),
  );
}

/// The import screen's body; the cubit holds the paste, the pick and
/// the report, so this only renders and forwards taps.
class CsvImportView extends StatelessWidget {
  const CsvImportView({
    super.key,
    required this.canUsers,
    required this.canPapers,
  });

  final bool canUsers;
  final bool canPapers;

  Future<void> _pick(BuildContext context) async {
    final cubit = context.read<CsvImportCubit>();
    final notice = context.read<NoticeCubit>();
    final file = await fp.FilePicker.pickFile(
      type: fp.FileType.custom,
      allowedExtensions: SpreadsheetImportFile.allowedExtensions,
    );
    if (file == null) return;
    final kind = SpreadsheetImportFile.classify(file.name);
    if (kind == SpreadsheetFileKind.unsupported) {
      notice.show('csvImport.unsupportedFile');
      return;
    }
    final bytes = await file.readAsBytes();
    if (bytes.length > SpreadsheetImportFile.maxBytes) {
      notice.show('csvImport.fileTooLarge');
      return;
    }
    if (kind == SpreadsheetFileKind.xlsx) {
      cubit.pickedXlsx(file.name, base64Encode(bytes));
    } else if (kind == SpreadsheetFileKind.pdf) {
      cubit.pickedPdf(file.name, base64Encode(bytes));
    } else {
      cubit.pickedCsv(file.name, utf8.decode(bytes, allowMalformed: true));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return Scaffold(
      appBar: adminBar(t, context),
      body: BlocSelector<CsvImportCubit, CsvImportState, CsvImportState>(
        selector: (state) => state,
        builder: (context, state) {
          final cubit = context.read<CsvImportCubit>();
          final report = state.report;
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              adminPageTitle(t, t('csvImport.title'), t('csvImport.subtitle')),
              const SizedBox(height: Tk.s4),
              CsvImportKindPicker(
                t: t,
                state: state,
                canUsers: canUsers,
                canPapers: canPapers,
                onKind: cubit.setKind,
              ),
              const SizedBox(height: Tk.s4),
              OutlinedButton(
                onPressed: state.busy ? null : () => _pick(context),
                child: Text(t('csvImport.chooseFile')),
              ),
              if (state.fileName != null) ...[
                const SizedBox(height: Tk.s2),
                Text(
                  t('csvImport.chosen').replaceAll('{name}', state.fileName!),
                  style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                ),
              ],
              const SizedBox(height: Tk.s3),
              FlowField(
                label: t('csvImport.orPaste'),
        optional: true,
                initialValue: state.pasteText,
                maxLines: 8,
                textAlign: TextAlign.left,
                onChanged: cubit.edited,
              ),
              const SizedBox(height: Tk.s4),
              CsvImportActions(
                t: t,
                state: state,
                onPreview: () => cubit.run(dryRun: true),
                onCommit: () => cubit.run(dryRun: false),
              ),
              if (report != null) ...[
                const SizedBox(height: Tk.s5),
                CsvImportReportCard(t: t, report: report),
              ],
            ],
          );
        },
      ),
    );
  }
}
