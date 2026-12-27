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

  /// Null when the payload carries no status at all: no badge is shown then,
  /// exactly as before. Any present value other than `disabled` read as
  /// active before, and still does.
  static UserAccountStatus? fromPayload(PayloadDto user) {
    if (!user.hasValue('status')) return null;
    return user.string('status') == 'disabled'
        ? UserAccountStatus.disabled
        : UserAccountStatus.active;
  }
}

/// One person as the users, access and capabilities screens print them.
///
/// Parsed once from the server payload; widgets read typed fields only.
/// Missing text stays empty rather than printing `null`, and missing lists
/// stay empty — nothing is invented. [payload] is kept solely as the
/// navigation extra the capabilities route already expects.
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
    required this.payload,
  });

  factory SettingsUserDto.fromPayload(PayloadDto user) => SettingsUserDto(
    id: user.string('id') ?? '',
    fullName: user.string('fullName') ?? '',
    email: user.string('email') ?? '',
    status: UserAccountStatus.fromPayload(user),
    roleCodes: user.strings('roleCodes'),
    siteIds: user.strings('siteIds'),
    typeCodes: user.strings('typeCodes'),
    departmentId: user.string('departmentId'),
    payload: user,
  );

  static List<SettingsUserDto> listFromPayloads(List<PayloadDto> users) => [
    for (final user in users) SettingsUserDto.fromPayload(user),
  ];

  final String id;
  final String fullName;
  final String email;
  final UserAccountStatus? status;
  final List<String> roleCodes;
  final List<String> siteIds;
  final List<String> typeCodes;
  final String? departmentId;
  final PayloadDto payload;

  /// The access list badges a person with no document types as pending.
  bool get hasTypes => typeCodes.isNotEmpty;

  /// The type codes as one printed line, `CDV · INV`.
  String get typeCodesLabel => typeCodes.join(' · ');

  /// Account actions (suspend, reset, sessions) are never offered on the
  /// signed-in account itself.
  bool showAccountActions(String? myId) => id != myId;
}
