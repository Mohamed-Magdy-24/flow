import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';

/// How the archive list can be sorted; the default carries no value.
enum ArchiveSort {
  docDate(null, 'archive.sortDocDate'),
  created('created', 'archive.sortCreated'),
  title('title', 'archive.sortTitle');

  const ArchiveSort(this.value, this.labelKey);
  final String? value;
  final String labelKey;

  static ArchiveSort fromValue(String? value) => values.firstWhere(
    (sort) => sort.value == value,
    orElse: () => ArchiveSort.docDate,
  );
}

/// One location the archive can be scoped to.
class ArchiveSiteDto {
  const ArchiveSiteDto({required this.id, required this.label});

  factory ArchiveSiteDto.fromPayload(PayloadDto site) => ArchiveSiteDto(
    id: '${site.value('id')}',
    label: '${site.value('code') ?? site.value('nameEn')}',
  );

  final String id;
  final String label;

  static List<ArchiveSiteDto> listFrom(List<PayloadDto> sites) => [
    for (final site in sites) ArchiveSiteDto.fromPayload(site),
  ];
}

/// The archive search answer: its records, display-ready.
class ArchiveListDto {
  const ArchiveListDto({required this.records});

  factory ArchiveListDto.fromPayload(PayloadDto result) => ArchiveListDto(
    records: [
      for (final record in result.list('items'))
        ArchiveRecordDto.fromPayload(record),
    ],
  );

  final List<ArchiveRecordDto> records;
}

/// One legacy record in the archive list, display-ready.
class ArchiveRecordDto {
  const ArchiveRecordDto({
    required this.id,
    required this.title,
    required this.typeCode,
    required this.metaLine,
    required this.fileCount,
  });

  factory ArchiveRecordDto.fromPayload(PayloadDto record) => ArchiveRecordDto(
    id: '${record.value('id')}',
    title: '${record.value('title')}',
    typeCode: '${record.value('typeCode')}',
    metaLine:
        '${record.value('docDate')} · ${record.value('siteCode')}'
        '${record.hasValue('referenceNo') ? ' · ${record.value('referenceNo')}' : ''}',
    fileCount: record.value('fileCount'),
  );

  final String id;
  final String title;
  final String typeCode;
  final String metaLine;
  final Object? fileCount;

  String filesLabel(Strings t) => '${t('archive.files')}: $fileCount';
}

/// One file attached to an archive record.
class ArchiveFileDto {
  const ArchiveFileDto({
    required this.id,
    required this.fileName,
    required this.sizeLabel,
  });

  factory ArchiveFileDto.fromPayload(PayloadDto file) => ArchiveFileDto(
    id: '${file.value('id')}',
    fileName: '${file.value('fileName')}',
    sizeLabel: file.value('byteSize') is num
        ? fileSize((file.value('byteSize') as num).toInt())
        : null,
  );

  final String id;
  final String fileName;
  final String? sizeLabel;
}

/// One live document linked to an archive record.
class ArchiveLinkDto {
  const ArchiveLinkDto({
    required this.documentId,
    required this.number,
    required this.summary,
  });

  factory ArchiveLinkDto.fromPayload(PayloadDto link) => ArchiveLinkDto(
    documentId: '${link.value('documentId')}',
    number: '${link.value('number') ?? '-'}',
    summary: '${link.value('summary') ?? ''}',
  );

  final String documentId;
  final String number;
  final String summary;
}

/// One archive record with its files and linked documents, display-ready.
/// Optional rows stay null and are hidden; nothing is invented for them.
class ArchiveItemDto {
  const ArchiveItemDto({
    required this.title,
    required this.typeCode,
    required this.docDate,
    required this.siteCode,
    required this.referenceNo,
    required this.notes,
    required this.files,
    required this.links,
  });

  factory ArchiveItemDto.fromPayload(PayloadDto data) {
    final item = data.dto('item');
    return ArchiveItemDto(
      title: '${item.value('title')}',
      typeCode: '${item.value('typeCode')}',
      docDate: '${item.value('docDate')}',
      siteCode: '${item.value('siteCode')}',
      referenceNo: item.hasValue('referenceNo')
          ? '${item.value('referenceNo')}'
          : null,
      notes: item.hasValue('notes') ? '${item.value('notes')}' : null,
      files: [
        for (final file in data.list('files')) ArchiveFileDto.fromPayload(file),
      ],
      links: [
        for (final link in data.list('links')) ArchiveLinkDto.fromPayload(link),
      ],
    );
  }

  final String title;
  final String typeCode;
  final String docDate;
  final String siteCode;
  final String? referenceNo;
  final String? notes;
  final List<ArchiveFileDto> files;
  final List<ArchiveLinkDto> links;
}

/// The bulk-import result, as the sentence the list shows after it.
class ArchiveImportSummaryDto {
  const ArchiveImportSummaryDto({
    required this.created,
    required this.duplicates,
    required this.failed,
  });

  factory ArchiveImportSummaryDto.fromPayload(PayloadDto result) =>
      ArchiveImportSummaryDto(
        created: result.value('created') ?? 0,
        duplicates: result.value('duplicates') ?? 0,
        failed: result.value('failed') ?? 0,
      );

  final Object? created;
  final Object? duplicates;
  final Object? failed;

  String sentence(Strings t) =>
      t('archive.importSummary')
          .replaceAll('{created}', '$created')
          .replaceAll('{duplicates}', '$duplicates')
          .replaceAll('{failed}', '$failed');
}
