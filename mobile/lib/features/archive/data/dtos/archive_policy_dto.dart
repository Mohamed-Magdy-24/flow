import 'package:flow_mobile/core/domain/payload_dto.dart';

/// The auto-archive rule. [days] is null when the server did not send a
/// number; the caller decides whether that is a failure.
class ArchivePolicyDto {
  const ArchivePolicyDto({required this.days});

  factory ArchivePolicyDto.fromPayload(PayloadDto payload) =>
      ArchivePolicyDto(days: payload.number('autoArchiveDays')?.toInt());

  final int? days;
}
