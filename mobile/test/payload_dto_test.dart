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
      expect(dto.dto('owner').display('name'), 'Ops');
      expect(dto.list('items').map((e) => e.string('id')), ['a', 'b']);
      expect(dto.display('missing'), '—');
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
