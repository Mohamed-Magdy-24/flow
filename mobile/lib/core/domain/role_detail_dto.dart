import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One role in the server's catalogue: its code and the flags that gate
/// who may offer it. Parsed once at the `/me` boundary; screens read the
/// fields, never the payload keys.
final class RoleDetailDto {
  const RoleDetailDto({
    required this.code,
    this.adminGrantOnly = false,
    this.topApprover = false,
  });

  factory RoleDetailDto.fromPayload(PayloadDto payload) => RoleDetailDto(
    code: payload.stringOr('code'),
    adminGrantOnly: payload.boolean('adminGrantOnly'),
    topApprover: payload.boolean('topApprover'),
  );

  final String code;

  /// Offered only to an account that may grant administrator roles.
  final bool adminGrantOnly;

  /// Sits at the top of an approval chain.
  final bool topApprover;
}
