import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One counter answer. A missing or non-numeric count reads as zero so
/// the shell stays usable; the server still decides the real number.
class ShellCountDto {
  const ShellCountDto({required this.count});

  factory ShellCountDto.fromPayload(PayloadDto payload, String key) {
    final value = payload.value(key);
    return ShellCountDto(count: value is num ? value.toInt() : 0);
  }

  final int count;
}
