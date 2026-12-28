import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/csv_import_cubit.dart';

/// Which kind of rows the file holds — users, papers, or whichever the
/// account may import — with what importing that kind means.
class CsvImportKindPicker extends StatelessWidget {
  const CsvImportKindPicker({
    super.key,
    required this.t,
    required this.state,
    required this.canUsers,
    required this.canPapers,
    required this.onKind,
  });

  final Strings t;
  final CsvImportState state;
  final bool canUsers;
  final bool canPapers;
  final ValueChanged<String> onKind;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: Tk.s2,
          children: [
            if (canUsers)
              ChoiceChip(
                label: Text(t('csvImport.users')),
                selected: state.kind == 'users',
                onSelected: (_) => onKind('users'),
              ),
            if (canPapers)
              ChoiceChip(
                label: Text(t('csvImport.papers')),
                selected: state.kind == 'papers',
                onSelected: (_) => onKind('papers'),
              ),
          ],
        ),
        const SizedBox(height: Tk.s3),
        Text(
          t(
            state.kind == 'users'
                ? 'csvImport.usersBody'
                : 'csvImport.papersBody',
          ),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
      ],
    );
  }
}

/// Check the file line by line first; import only once the check found
/// ready rows, so nothing lands unpreviewed.
class CsvImportActions extends StatelessWidget {
  const CsvImportActions({
    super.key,
    required this.t,
    required this.state,
    required this.onPreview,
    required this.onCommit,
  });

  final Strings t;
  final CsvImportState state;
  final VoidCallback onPreview;
  final VoidCallback onCommit;

  @override
  Widget build(BuildContext context) {
    final report = state.report;
    return Wrap(
      spacing: Tk.s3,
      runSpacing: Tk.s3,
      children: [
        OutlinedButton(
          onPressed: state.busy ? null : onPreview,
          child: Text(
            t(state.busy ? 'csvImport.checking' : 'csvImport.preview'),
          ),
        ),
        if (report != null && report.dryRun && report.ready > 0)
          FilledButton(
            onPressed: state.busy ? null : onCommit,
            child: Text(t('csvImport.commit')),
          ),
      ],
    );
  }
}
