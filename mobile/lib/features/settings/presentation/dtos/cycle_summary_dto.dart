import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// One cycle on the cycles list (#34): its name in the reader's
/// language, its code, how many stages decide on it, and whether a
/// document type still runs it — the web list's row, parsed once so
/// the card only renders it.
class CycleSummaryDto {
  const CycleSummaryDto({
    required this.code,
    required this.docTypeCode,
    required this.name,
    required this.nameEn,
    required this.nameAr,
    required this.stepCount,
    required this.inUse,
  });

  factory CycleSummaryDto.fromCanvas(CycleCanvasDto canvas) => CycleSummaryDto(
    code: canvas.code,
    docTypeCode: canvas.docTypeCode,
    name: canvas.name,
    nameEn: canvas.nameEn,
    nameAr: canvas.nameAr,
    // The server counts approval and subflow cards; an older answer
    // without the count falls back to the board's own stages, which
    // are the same cards.
    stepCount: canvas.stepCount ?? canvas.board.stages.length,
    inUse: canvas.inUse,
  );

  final String code;
  final String docTypeCode;
  final String name;
  final String nameEn;
  final String nameAr;
  final int stepCount;

  /// False for a superseded version no type points at any more, kept
  /// for the papers that started on it.
  final bool inUse;

  /// The name as the web list resolves it: the reader's language
  /// first, then the other, then the stored name, then the code.
  String nameFor(bool isAr) {
    final preferred = isAr ? nameAr : nameEn;
    if (preferred.isNotEmpty) return preferred;
    final other = isAr ? nameEn : nameAr;
    if (other.isNotEmpty) return other;
    return name.isNotEmpty ? name : code;
  }

  String titleFor(bool isAr) => nameFor(isAr);

  /// "3 stages", in the reader's language.
  String stageCountLabel(Strings strings) =>
      strings('canvas.stageCount').replaceAll('{count}', '$stepCount');

  /// What the board editor is opened with. The editor finds its cycle
  /// by type code or cycle code; handing it this cycle's own code
  /// lands on exactly this cycle — a superseded version included —
  /// never on the live cycle that replaced it.
  String get boardTypeCode => code;

  /// The board title, as the document-type editor titles it.
  String boardTitleFor(bool isAr) => '$code · ${nameFor(isAr)}';
}
