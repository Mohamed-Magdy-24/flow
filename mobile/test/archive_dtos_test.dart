import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/archive/data/repositories/archive_repository_impl.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flutter_test/flutter_test.dart';

const _strings = Strings('en');

class _FakeApi extends ApiClient {
  _FakeApi(this.answer);

  final Map<String, Object?> answer;

  @override
  Future<PayloadDto> getDto(String path) async => PayloadDto(answer);
}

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

    test('the search answer parses its records once', () async {
      final records = await ArchiveRepositoryImpl(
        _FakeApi({
          'items': [
            {'id': 'a1', 'title': 'Old invoice', 'typeCode': 'CDV'},
          ],
        }),
      ).search();
      expect(records.single.id, 'a1');
      expect(await ArchiveRepositoryImpl(_FakeApi({})).search(), isEmpty);
    });
    test('sites prefer the code', () {
      ArchiveSiteDto site(Map<String, Object?> row) =>
          ArchiveSiteDto.fromSite(SiteDto.fromJson(PayloadDto(row)));
      expect(site({'id': 's1', 'code': 'BNF', 'nameEn': 'First'}).label, 'BNF');
      expect(site({'id': 's2', 'nameEn': 'Second'}).label, 'Second');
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

    test('the policy number is read at the boundary, missing fails', () async {
      expect(
        await ArchiveRepositoryImpl(_FakeApi({'autoArchiveDays': 365}))
            .autoArchiveDays(),
        365,
      );
      await expectLater(
        ArchiveRepositoryImpl(_FakeApi({})).autoArchiveDays(),
        throwsA(isA<TypeError>()),
      );
    });
  });
}
