import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_payload_rows.dart';

/// One linked paper: where it came from or what it produced.
class LinkedPaperDto {
  const LinkedPaperDto({
    required this.id,
    required this.numberLabel,
    required this.navCodeLabel,
    required this.summary,
    required this.statusKey,
    required this.required,
  });

  final String id;
  final String numberLabel;
  final String? navCodeLabel;
  final String summary;
  final String statusKey;
  final bool required;
}

/// The papers this one came from and the papers it produced, each with
/// its own state.
class DocumentLinksDto {
  const DocumentLinksDto({required this.parents, required this.children});

  factory DocumentLinksDto.fromPayload(PayloadDto? links, Strings t) {
    final payload = links ?? const PayloadDto.empty();
    return DocumentLinksDto(
      parents: [
        for (final row in payloadRows(payload.value('parents')))
          _row(
            row,
            t,
            'parentId',
            'parentNumber',
            'parentNavCode',
            'parentSummary',
            'parentStatus',
          ),
      ],
      children: [
        for (final row in payloadRows(payload.value('children')))
          _row(
            row,
            t,
            'childId',
            'childNumber',
            'childNavCode',
            'childSummary',
            'childStatus',
          ),
      ],
    );
  }

  final List<LinkedPaperDto> parents;
  final List<LinkedPaperDto> children;

  bool get isEmpty => parents.isEmpty && children.isEmpty;
  bool get hasBoth => parents.isNotEmpty && children.isNotEmpty;

  static LinkedPaperDto _row(
    PayloadDto row,
    Strings t,
    String idKey,
    String numberKey,
    String navCodeKey,
    String summaryKey,
    String statusKey,
  ) => LinkedPaperDto(
    id: '${row[idKey]}',
    numberLabel: Strings.ltr('${row[numberKey] ?? t('linksNoNumber')}'),
    navCodeLabel: row[navCodeKey] == null
        ? null
        : Strings.ltr('Navision ${row[navCodeKey]}'),
    summary: '${row[summaryKey]}',
    statusKey: '${row[statusKey]}',
    required: row.boolean('required'),
  );
}
