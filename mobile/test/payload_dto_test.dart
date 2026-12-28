import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('PayloadDto boundary', () {
    test('wraps decoded JSON and reads typed display values', () {
      final dto = PayloadDto.fromDynamic({
        'id': 'd1',
        'total': '12.5',
        'active': true,
        'owner': {'name': 'Ops'},
        'items': [
          {'id': 'a'},
          {'id': 'b'},
        ],
      });
      expect(dto.string('id'), 'd1');
      expect(dto.decimal('total'), 12.5);
      expect(dto.boolean('active'), isTrue);
      expect(dto.dto('owner').string('name'), 'Ops');
      expect(dto.list('items').map((e) => e.string('id')), ['a', 'b']);
      expect(dto.string('missing'), isNull);
    });

    test('non-object payloads become empty and equality is by content', () {
      expect(PayloadDto.fromDynamic(null).isEmpty, isTrue);
      expect(PayloadDto.fromDynamic('x').isEmpty, isTrue);
      expect(const PayloadDto({'a': 1}), const PayloadDto({'a': 1}));
      expect(
        const PayloadDto({'a': 1}).hashCode,
        const PayloadDto({'a': 1}).hashCode,
      );
    });

    test('text reads absent and empty as null', () {
      const dto = PayloadDto({'name': 'Ops', 'blank': ''});
      expect(dto.text('name'), 'Ops');
      expect(dto.text('blank'), isNull);
      expect(dto.text('missing'), isNull);
    });

    test('rows skip what is not an object row', () {
      expect(const PayloadDto.empty().rows('items'), isEmpty);
      expect(const PayloadDto({'items': 'nope'}).rows('items'), isEmpty);
      final rows = PayloadDto.fromDynamic({
        'items': [
          {'id': 'a'},
          'junk',
          7,
          {'id': 'b'},
        ],
      }).rows('items');
      expect(rows.map((row) => row.string('id')), ['a', 'b']);
    });

    test('toJson round-trips for transport only', () {
      final dto = PayloadDto.fromDynamic({'a': 1});
      expect(dto.toJson(), {'a': 1});
      expect(
        PayloadDto.listFromDynamic([
          {'a': 1},
          null,
        ]).length,
        2,
      );
    });
  });
}
