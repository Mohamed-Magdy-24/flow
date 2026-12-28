import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Whether an account may sign in, as the users list badges it. Carries its
/// translation key and badge tone so the card only renders them.
enum UserAccountStatus {
  active('g.active', Tone.success),
  disabled('g.suspended', Tone.danger);

  const UserAccountStatus(this.labelKey, this.tone);

  final String labelKey;
  final Tone tone;

  bool get isDisabled => this == UserAccountStatus.disabled;

  /// Null when the server sent no status at all: no badge is shown then,
  /// exactly as before. Any present value other than `disabled` read as
  /// active before, and still does. The user DTO reads the wire value
  /// once and hands it here typed.
  static UserAccountStatus? fromWire(String? status) => switch (status) {
    null => null,
    'disabled' => UserAccountStatus.disabled,
    _ => UserAccountStatus.active,
  };
}

/// One person as the users, access and capabilities screens print them.
///
/// Parsed once from the server payload; widgets read typed fields only.
/// Missing text stays empty rather than printing `null`, and missing lists
/// stay empty — nothing is invented. The capabilities route carries this
/// DTO itself as its extra.
class SettingsUserDto {
  const SettingsUserDto({
    required this.id,
    required this.fullName,
    required this.email,
    required this.status,
    required this.roleCodes,
    required this.siteIds,
    required this.typeCodes,
    required this.departmentId,
  });

  /// No person carried by the route: empty, nothing invented.
  const SettingsUserDto.empty()
    : id = '',
      fullName = '',
      email = '',
      status = null,
      roleCodes = const [],
      siteIds = const [],
      typeCodes = const [],
      departmentId = null;

  factory SettingsUserDto.fromPayload(PayloadDto user) => SettingsUserDto(
    id: user.string('id') ?? '',
    fullName: user.string('fullName') ?? '',
    email: user.string('email') ?? '',
    status: UserAccountStatus.fromWire(user.string('status')),
    roleCodes: user.strings('roleCodes'),
    siteIds: user.strings('siteIds'),
    typeCodes: user.strings('typeCodes'),
    departmentId: user.string('departmentId'),
  );

  final String id;
  final String fullName;
  final String email;
  final UserAccountStatus? status;
  final List<String> roleCodes;
  final List<String> siteIds;
  final List<String> typeCodes;
  final String? departmentId;

  /// The access list badges a person with no document types as pending.
  bool get hasTypes => typeCodes.isNotEmpty;

  /// The type codes as one printed line, `CDV · INV`.
  String get typeCodesLabel => typeCodes.join(' · ');

  /// Account actions (suspend, reset, sessions) are never offered on the
  /// signed-in account itself.
  bool showAccountActions(String? myId) => id != myId;
}
