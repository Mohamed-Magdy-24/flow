import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// One linked paper: where it came from or what it produced.
class LinkedPaperDto {
  const LinkedPaperDto({
    required this.id,
    required this.number,
    required this.navCodeLabel,
    required this.summary,
    required this.statusKey,
    required this.required,
  });

  final String id;

  /// The paper's number as sent; null when it has none yet.
  final Object? number;
  final String? navCodeLabel;
  final String summary;
  final String statusKey;
  final bool required;

  /// The number in the reader's language, or the no-number words.
  String numberLabel(Strings t) =>
      Strings.ltr('${number ?? t('linksNoNumber')}');
}

/// The papers this one came from and the papers it produced, each with
/// its own state.
class DocumentLinksDto {
  const DocumentLinksDto({required this.parents, required this.children});

  /// No links read yet: empty, nothing invented.
  const DocumentLinksDto.empty() : parents = const [], children = const [];

  factory DocumentLinksDto.fromPayload(PayloadDto payload) {
    return DocumentLinksDto(
      parents: [
        for (final row in payload.rows('parents'))
          _row(
            row,
            'parentId',
            'parentNumber',
            'parentNavCode',
            'parentSummary',
            'parentStatus',
          ),
      ],
      children: [
        for (final row in payload.rows('children'))
          _row(
            row,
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
    String idKey,
    String numberKey,
    String navCodeKey,
    String summaryKey,
    String statusKey,
  ) => LinkedPaperDto(
    id: '${row.value(idKey)}',
    number: row.value(numberKey),
    navCodeLabel: row.value(navCodeKey) == null
        ? null
        : Strings.ltr('Navision ${row.value(navCodeKey)}'),
    summary: '${row.value(summaryKey)}',
    statusKey: '${row.value(statusKey)}',
    required: row.boolean('required'),
  );
}
