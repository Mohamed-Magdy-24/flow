import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_progress_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';

void main() {
  test('forecast and waiting reason ride the paper DTO (#21/#22)', () {
    final dto = PaperProgressDto.fromDocument(
      DocumentRecordDto.fromPayload(
        PayloadDto({
          'status': 'IN_REVIEW',
          'currentStep': 2,
          'progress': {'stage': 2, 'total': 3, 'percent': 33},
          'forecast': {
            'estimatedAt': '2026-12-30T10:00:00.000Z',
            'remainingHours': 70,
            'samples': 12,
          },
          'waitingReason': {
            'reason': 'Waiting for the supplier invoice',
            'byName': 'Dina',
          },
        }),
      ),
    );
    expect(dto.forecastSamples, 12);
    expect(dto.forecastAt, '2026-12-30T10:00:00.000Z');
    expect(dto.waitingReason, 'Waiting for the supplier invoice');
    expect(dto.waitingReasonBy, 'Dina');
  });

  test('no forecast in the payload stays no forecast', () {
    final dto = PaperProgressDto.fromDocument(
      DocumentRecordDto.fromPayload(
        PayloadDto({'status': 'IN_REVIEW', 'currentStep': 1}),
      ),
    );
    expect(dto.forecastAt, isNull);
    expect(dto.waitingReason, isNull);
  });

  test('chat mention is a muteable event (#38)', () {
    expect(
      NotificationEvent.values.map((e) => e.wire),
      contains('chat_mention'),
    );
  });
}
