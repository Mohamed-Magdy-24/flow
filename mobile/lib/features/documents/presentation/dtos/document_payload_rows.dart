import 'package:flow_mobile/core/domain/payload_dto.dart';

/// The object rows of a server list. A field the page does not expect
/// is skipped, never a crash and never an invented empty row.
List<PayloadDto> payloadRows(Object? value) => value is List
    ? value
          .whereType<Map<String, Object?>>()
          .map(PayloadDto.fromDynamic)
          .toList()
    : const [];
