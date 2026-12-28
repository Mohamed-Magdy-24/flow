import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/signature_image_cache.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_timeline_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/timeline_signature_image.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  group('SignatureImageCache', () {
    test('one fetch per step/revision, shared by concurrent readers', () async {
      var calls = 0;
      final cache = SignatureImageCache((stepNo, revision) async {
        calls++;
        return [stepNo, revision];
      });
      final results = await Future.wait([
        cache.bytes(1, 1),
        cache.bytes(1, 1),
        cache.bytes(1, 2),
        cache.bytes(2, 1),
      ]);
      expect(calls, 3);
      expect(results.first, [1, 1]);
      await cache.bytes(1, 1);
      expect(calls, 3);
    });

    test(
      'a failed or empty answer is evicted so a rebuild can retry',
      () async {
        var calls = 0;
        final cache = SignatureImageCache((stepNo, revision) async {
          calls++;
          if (calls == 1) throw StateError('offline');
          if (calls == 2) return null;
          return [9];
        });
        expect(await cache.bytes(1, 1), isNull);
        expect(await cache.bytes(1, 1), isNull);
        expect(await cache.bytes(1, 1), [9]);
        expect(calls, 3);
        await cache.bytes(1, 1);
        expect(calls, 3);
      },
    );

    test('oldest pictures are dropped past the capacity', () async {
      var calls = 0;
      final cache = SignatureImageCache((stepNo, revision) async {
        calls++;
        return [stepNo];
      }, capacity: 2);
      await cache.bytes(1, 1);
      await cache.bytes(2, 1);
      await cache.bytes(3, 1);
      expect(cache.size, 2);
      await cache.bytes(1, 1);
      expect(calls, 4);
    });
  });

  group('document DTOs', () {
    test('missing fields stay empty instead of crashing or inventing', () {
      const t = Strings('en');
      final timeline = DocumentTimelineDto.fromDocument(
        const DocumentRecordDto(),
        t,
      );
      expect(timeline.isEmpty, isTrue);

      final header = DocumentHeaderDto.fromDocument(const DocumentRecordDto());
      expect(header.status, isNull);
      expect(header.currentStep, isNull);
      expect(header.hasWhere, isFalse);

      final slot = DocumentAttachmentSlotDto.fromPayload(
        const PayloadDto.empty(),
      );
      expect(slot.name(isAr: false), isNull);
      expect(slot.key, isNull);
    });

    test('a signed step without a revision asks for no picture '
        'but still names the signer', () {
      const step = TimelineStepDto(
        stepNo: 2,
        decision: 'APPROVED',
        signed: true,
        signerName: 'Sara',
      );
      expect(step.canLoadSignature, isFalse);
      expect(step.signatureCaption, 'Sara');
    });

    test('pending row joins holder names and skips unnamed holders', () {
      const t = Strings('en');
      final timeline = DocumentTimelineDto.fromDocument(
        DocumentRecordDto.fromPayload(
          const PayloadDto({
            'status': 'IN_REVIEW',
            'currentStep': 3,
            'revision': 2,
            'pendingHolders': [
              {'name': 'Omar'},
              {'name': ''},
              <String, dynamic>{},
            ],
          }),
        ),
        t,
      );
      expect(timeline.rows, hasLength(1));
      expect(timeline.rows.single.isPending, isTrue);
      expect(timeline.rows.single.assigneeName, contains('Omar'));
    });
  });

  testWidgets('signature widget loads once across rebuilds and keeps '
      'the signer name when there is no picture', (tester) async {
    var calls = 0;
    Future<List<int>?> load(int stepNo, int revision) async {
      calls++;
      return null;
    }

    Widget host() => MaterialApp(
      home: Scaffold(
        body: TimelineSignatureImage(
          stepNo: 1,
          revision: 1,
          load: load,
          signerName: 'Sara',
        ),
      ),
    );
    await tester.pumpWidget(host());
    await tester.pump();
    await tester.pumpWidget(host());
    await tester.pump();
    expect(calls, 1);
    expect(find.text('Sara'), findsOneWidget);
  });
}
