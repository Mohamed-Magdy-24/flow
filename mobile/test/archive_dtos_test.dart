import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/archive/data/dtos/archive_policy_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_record_dto.dart';
import 'package:flutter_test/flutter_test.dart';

const _strings = Strings('en');

void main() {
  group('archive list', () {
    test('a record row is display-ready, reference only when present', () {
      final record = ArchiveRecordDto.fromPayload(
        PayloadDto({
          'id': 'a1',
          'title': 'Old invoice',
          'typeCode': 'CDV',
          'docDate': '2020-01-02',
          'siteCode': 'BNF',
          'referenceNo': 'REF-1',
          'fileCount': 3,
        }),
      );
      expect(record.metaLine, '2020-01-02 · BNF · REF-1');
      expect(record.filesLabel(_strings), '${_strings('archive.files')}: 3');

      final bare = ArchiveRecordDto.fromPayload(
        PayloadDto({'id': 'a2', 'docDate': '2020-01-02', 'siteCode': 'BNF'}),
      );
      expect(bare.metaLine, '2020-01-02 · BNF');
    });

    test('sort values round-trip through the enum', () {
      expect(ArchiveSort.fromValue(null), ArchiveSort.docDate);
      expect(ArchiveSort.fromValue('created'), ArchiveSort.created);
      expect(ArchiveSort.fromValue('bogus'), ArchiveSort.docDate);
      expect(ArchiveSort.title.labelKey, 'archive.sortTitle');
    });

    test('the list answer parses its records once', () {
      final list = ArchiveListDto.fromPayload(PayloadDto({
        'items': [
          {'id': 'a1', 'title': 'Old invoice', 'typeCode': 'CDV'},
        ],
      }));
      expect(list.records.single.id, 'a1');
      expect(ArchiveListDto.fromPayload(const PayloadDto.empty()).records,
          isEmpty);
    });
    test('sites prefer the code', () {
      expect(
        ArchiveSiteDto.fromPayload(
          PayloadDto({'id': 's1', 'code': 'BNF', 'nameEn': 'First'}),
        ).label,
        'BNF',
      );
      expect(
        ArchiveSiteDto.fromPayload(PayloadDto({'id': 's2', 'nameEn': 'Second'}))
            .label,
        'Second',
      );
    });
  });

  group('archive item', () {
    test('details, files and links; optional rows stay null', () {
      final item = ArchiveItemDto.fromPayload(
        PayloadDto({
          'item': {
            'title': 'Old invoice',
            'typeCode': 'CDV',
            'docDate': '2020-01-02',
            'siteCode': 'BNF',
          },
          'files': [
            {'id': 'f1', 'fileName': 'scan.pdf', 'byteSize': 2048},
            {'id': 'f2', 'fileName': 'note.txt'},
          ],
          'links': [
            {'documentId': 'd1', 'number': 'CDV-1', 'summary': 'Live paper'},
          ],
        }),
      );
      expect(item.referenceNo, isNull);
      expect(item.notes, isNull);
      expect(item.files.first.sizeLabel, '2.0 KB');
      expect(item.files.last.sizeLabel, isNull);
      expect(item.links.single.documentId, 'd1');
    });

    test('the import summary fills its sentence', () {
      final summary = ArchiveImportSummaryDto.fromPayload(
        PayloadDto({'created': 4, 'duplicates': 1}),
      );
      expect(summary.sentence(_strings), contains('4'));
      expect(summary.sentence(_strings), contains('0'));
    });

    test('a missing policy number stays null', () {
      expect(
        ArchivePolicyDto.fromPayload(PayloadDto({'autoArchiveDays': 365})).days,
        365,
      );
      expect(
        ArchivePolicyDto.fromPayload(const PayloadDto.empty()).days,
        isNull,
      );
    });
  });

  group('navision', () {
    test('a source label names connection, source, site and owner', () {
      final source = NavisionSourceDto.fromPayload(
        PayloadDto({
          'integrationId': 'i1',
          'sourceId': 'src1',
          'connectionNameEn': 'NAV',
          'name': 'Papers',
          'siteId': 's1',
          'siteNameEn': 'First',
          'mine': true,
        }),
      );
      expect(source.integrationId, 'i1');
      expect(source.label(_strings), contains('NAV · Papers · First'));
      expect(source.label(_strings), contains(_strings('archive.navMine')));
    });

    test('papers and truncation', () {
      final papers = NavisionPapersDto.fromPayload(
        PayloadDto({
          'truncated': true,
          'items': [
            {
              'title': 'Paper',
              'type': 'CDV',
              'key': 'K1',
              'date': '2026-01-01',
            },
          ],
        }),
      );
      expect(papers.truncated, isTrue);
      expect(papers.papers.single.metaLine, 'K1 · 2026-01-01');
    });

    test('a record prints six fields and edits all of them', () {
      final record = NavisionRecordDto.fromPayload(
        PayloadDto({
          'key': 'K1',
          'fields': {for (var i = 0; i < 8; i++) 'f$i': 'v$i'},
        }),
      );
      expect(record.printedFields, hasLength(6));
      expect(record.printedFields.first.line, 'f0: v0');
      expect(record.editFields['f7'], 'v7');
      expect(record.blankFields['f7'], '');
    });

    test('a record without object fields reads as no fields', () {
      final record = NavisionRecordDto.fromPayload(
        PayloadDto({'key': 'K2', 'fields': 'broken'}),
      );
      expect(record.fields, isEmpty);
      final records = NavisionRecordsDto.fromPayload(
        PayloadDto({'writable': true, 'items': <Object?>[]}),
      );
      expect(records.writable, isTrue);
      expect(records.records, isEmpty);
    });

    test('a write carries create, update and delete shapes', () {
      expect(NavisionWriteDto.save('', {'name': 'x', 'note': ''}).toPayload().toJson(),
          {'action': 'create', 'values': {'name': 'x'}});
      expect(NavisionWriteDto.save('k1', {'name': 'y'}).toPayload().toJson(),
          {'action': 'update', 'key': 'k1', 'values': {'name': 'y'}});
      expect(const NavisionWriteDto.delete('k1').toPayload().toJson(),
          {'action': 'delete', 'key': 'k1'});
    });
    test('a module label names the module and its entity set', () {
      final module = NavisionModuleDto.fromPayload(
        PayloadDto({
          'integrationId': 'i1',
          'sourceId': 'src1',
          'name': 'Items',
          'entitySet': 'items',
        }),
      );
      expect(module.label, 'Items · items');
    });
  });
}
