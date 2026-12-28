import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// One cycle canvas as the repository parsed it: which type it runs,
/// its name in both languages and stage count for the cycles list,
/// whether a type still points at it, and its board ready to print
/// and edit.
class CycleCanvasDto {
  const CycleCanvasDto({
    required this.docTypeCode,
    required this.code,
    required this.board,
    this.name = '',
    this.nameEn = '',
    this.nameAr = '',
    this.stepCount,
    this.inUse = true,
  });

  factory CycleCanvasDto.fromPayload(SettingsPayload canvas) => CycleCanvasDto(
    docTypeCode: canvas.stringOr('docTypeCode'),
    code: canvas.stringOr('code'),
    name: canvas.stringOr('name'),
    nameEn: canvas.stringOr('nameEn'),
    nameAr: canvas.stringOr('nameAr'),
    stepCount: canvas.integer('stepCount'),
    // Only a literal false marks a superseded version, as on the web
    // list; an absent flag is a live cycle, not an old one.
    inUse: canvas.value('inUse') != false,
    board: CycleBoardDto.fromCanvas(
      canvas,
      docTypeCode: canvas.stringOr('docTypeCode'),
    ),
  );

  final String docTypeCode;
  final String code;
  final String name;
  final String nameEn;
  final String nameAr;
  final int? stepCount;
  final bool inUse;
  final CycleBoardDto board;
}
