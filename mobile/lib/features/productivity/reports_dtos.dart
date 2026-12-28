import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/productivity/productivity_actions.dart';

/// The setup checklist exactly as `/setup-assistant` answers it: the
/// same steps, order, percent and ready flag the web tools page shows.
class SetupAssistantView {
  const SetupAssistantView({
    required this.steps,
    required this.percentComplete,
    required this.ready,
    this.nextStepKey,
  });

  final List<SetupStepView> steps;
  final int percentComplete;
  final bool ready;
  final String? nextStepKey;

  factory SetupAssistantView.fromDto(PayloadDto dto) => SetupAssistantView(
    steps: [
      for (final row in dto.rawList('steps')) ?SetupStepView.tryFromJson(row),
    ],
    percentComplete: dto.integer('percentComplete') ?? 0,
    ready: dto.boolean('ready'),
    nextStepKey: dto.text('nextStepKey'),
  );
}

/// One downloadable report on the tools page, mirroring the web rows:
/// papers by department, papers by person, and the audit-log export.
/// The server gates each download; the page shows every row, as web does.
enum ReportKind {
  departments(
    'departments',
    'papers-by-department',
    'productivity.byDepartment',
  ),
  people('people', 'papers-by-person', 'productivity.byPerson'),
  audit('audit', 'audit-log', 'productivity.auditExport');

  const ReportKind(this.wire, this.fileStem, this.labelKey);

  final String wire;

  /// The file name stem the web download uses.
  final String fileStem;
  final String labelKey;

  String path(ReportFormat format) => reportPath(wire, format.wire);
  String fileName(ReportFormat format) => '$fileStem.${format.wire}';
}

enum ReportFormat {
  csv('csv'),
  xlsx('xlsx'),
  pdf('pdf');

  const ReportFormat(this.wire);

  final String wire;
  String get label => wire.toUpperCase();
}

/// One checklist row, ready to render: title in the person's language,
/// done/pending wording, and whether it opens its exact screen.
class SetupStepRowDto {
  const SetupStepRowDto({
    required this.title,
    required this.stateLabel,
    required this.done,
    required this.target,
  });

  factory SetupStepRowDto.fromStep(SetupStepView step, Strings t) =>
      SetupStepRowDto(
        title: t.isAr ? step.titleAr : step.titleEn,
        stateLabel: t(step.done ? 'productivity.done' : 'productivity.pending'),
        done: step.done,
        target: step.target,
      );

  final String title;
  final String stateLabel;
  final bool done;
  final String? target;
}

/// The checklist card, ready to render.
class SetupChecklistDto {
  const SetupChecklistDto({required this.summary, required this.rows});

  factory SetupChecklistDto.fromView(SetupAssistantView view, Strings t) =>
      SetupChecklistDto(
        summary: view.ready
            ? t('productivity.setupReady')
            : t('productivity.setupProgress')
                  .replaceAll('{percent}', '${view.percentComplete}'),
        rows: [
          for (final step in view.steps) SetupStepRowDto.fromStep(step, t),
        ],
      );

  final String summary;
  final List<SetupStepRowDto> rows;
}
