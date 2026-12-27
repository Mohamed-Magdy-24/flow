import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';

/// The signed-in account as the account page prints it.
class AccountProfileDto {
  const AccountProfileDto({
    required this.fullName,
    required this.jobTitle,
    required this.phone,
    required this.publicId,
    required this.email,
    required this.hasAvatar,
    required this.roleCodes,
    required this.typeCodes,
    required this.siteCodes,
  });

  factory AccountProfileDto.fromPayload(PayloadDto me) => AccountProfileDto(
    fullName: '${me.value('fullName') ?? ''}',
    jobTitle: '${me.value('jobTitle') ?? ''}',
    phone: '${me.value('phone') ?? ''}',
    publicId: '${me.value('publicId') ?? ''}',
    email: '${me.value('email') ?? ''}',
    hasAvatar: me.boolean('hasAvatar'),
    roleCodes: me.strings('roles'),
    typeCodes: me.strings('typeCodes'),
    siteCodes: [
      for (final site in me.rawList('sites'))
        '${PayloadDto.fromDynamic(site).value('code') ?? PayloadDto.fromDynamic(site).value('nameEn')}',
    ],
  );

  final String fullName;
  final String jobTitle;
  final String phone;
  final String publicId;
  final String email;
  final bool hasAvatar;
  final List<String> roleCodes;
  final List<String> typeCodes;
  final List<String> siteCodes;

  /// The avatar's fallback letter.
  String get initial =>
      fullName.trim().isEmpty ? '?' : fullName.trim()[0].toUpperCase();

  List<String> roleLabels(Strings strings) => [
    for (final role in roleCodes) strings('roles.$role'),
  ];
}

/// The profile fields as typed, against what the server last sent: the
/// unsaved-changes and save-enabled decisions, out of the build.
class ProfileDraftDto {
  const ProfileDraftDto({
    required this.name,
    required this.job,
    required this.phone,
  });

  final String name;
  final String job;
  final String phone;

  bool get validName => name.trim().length >= 2;

  bool isDirtyVs(AccountProfileDto? profile) =>
      profile != null &&
      (name.trim() != profile.fullName ||
          job.trim() != profile.jobTitle ||
          phone.trim() != profile.phone);
}

/// The password fields as typed: when changing is allowed, and when the
/// confirmation disagrees, decided once.
class PasswordDraftDto {
  const PasswordDraftDto({
    required this.current,
    required this.next,
    required this.confirm,
  });

  final String current;
  final String next;
  final String confirm;

  bool get canChange =>
      current.isNotEmpty && next.length >= 8 && confirm == next;

  bool get mismatch => confirm.isNotEmpty && confirm != next;
}

/// One signed-in device as the sessions list prints it.
class AccountSessionDto {
  const AccountSessionDto({
    required this.id,
    required this.current,
    required this.titleCurrent,
    required this.startedLabel,
    required this.lastActiveLabel,
  });

  factory AccountSessionDto.fromPayload(
    PayloadDto session, {
    required Strings strings,
  }) => AccountSessionDto(
    id: '${session.value('id')}',
    current: session.value('current') == true,
    titleCurrent: session.boolean('current'),
    startedLabel: _when(session.string('startedAt'), strings),
    lastActiveLabel: _when(session.string('lastActiveAt'), strings),
  );

  static List<AccountSessionDto> listFromPayloads(
    List<PayloadDto> sessions, {
    required Strings strings,
  }) => [
    for (final session in sessions)
      AccountSessionDto.fromPayload(session, strings: strings),
  ];

  final String id;
  final bool current;

  /// The title follows the typed boolean, the end button the raw flag;
  /// both readings are kept exactly as the page always made them.
  final bool titleCurrent;
  final String startedLabel;
  final String lastActiveLabel;

  String titleLabel(Strings strings) => titleCurrent
      ? strings('account.thisDevice')
      : strings('account.sessions');

  static String _when(String? iso, Strings strings) =>
      formatTimestamp(iso, fallback: '-', isAr: strings.isAr);
}
