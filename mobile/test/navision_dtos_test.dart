import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_record_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_view_dto.dart';
import 'package:flutter_test/flutter_test.dart';

const _strings = Strings('en');

void main() {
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
      expect(
        NavisionWriteDto.save(
          '',
          const NavisionEditFieldsDto({'name': 'x', 'note': ''}),
        ).toPayload(),
        {
          'action': 'create',
          'values': {'name': 'x'},
        },
      );
      expect(
        NavisionWriteDto.save(
          'k1',
          const NavisionEditFieldsDto({'name': 'y'}),
        ).toPayload(),
        {
          'action': 'update',
          'key': 'k1',
          'values': {'name': 'y'},
        },
      );
      expect(const NavisionWriteDto.delete('k1').toPayload(), {
        'action': 'delete',
        'key': 'k1',
      });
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
