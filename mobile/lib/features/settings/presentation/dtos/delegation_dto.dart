import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';

/// One delegation as the list prints it: who approves for whom, whether
/// it is live at [now], and the window it covers.
class DelegationDto {
  const DelegationDto({
    required this.id,
    required this.delegatorName,
    required this.delegateName,
    required this.active,
    required this.startsLabel,
    required this.endsLabel,
  });

  factory DelegationDto.fromPayload(
    PayloadDto delegation, {
    required DateTime now,
    required Strings strings,
  }) {
    final starts = DateTime.tryParse('${delegation.value('startsAt')}');
    final ends = DateTime.tryParse('${delegation.value('endsAt')}');
    return DelegationDto(
      id: '${delegation.value('id')}',
      delegatorName: '${delegation.value('delegatorName')}',
      delegateName: '${delegation.value('delegateName')}',
      active:
          starts != null &&
          ends != null &&
          !starts.isAfter(now) &&
          now.isBefore(ends),
      startsLabel: formatTimestamp(
        '${delegation.value('startsAt')}',
        isAr: strings.isAr,
      ),
      endsLabel: formatTimestamp(
        '${delegation.value('endsAt')}',
        isAr: strings.isAr,
      ),
    );
  }

  static List<DelegationDto> listFromPayloads(
    List<PayloadDto> delegations, {
    required DateTime now,
    required Strings strings,
  }) => [
    for (final delegation in delegations)
      DelegationDto.fromPayload(delegation, now: now, strings: strings),
  ];

  final String id;
  final String delegatorName;
  final String delegateName;
  final bool active;
  final String startsLabel;
  final String endsLabel;

  String activeLabel(Strings strings) =>
      active ? strings('active') : strings('delegation.inactive');

  Tone get activeTone => active ? Tone.success : Tone.neutral;

  /// A directional glyph points the way the reader travels, so it
  /// mirrors in Arabic.
  String arrowFor(Strings strings) => strings.isAr ? ' ← ' : ' → ';
}

/// A person a delegation can go to (the contact list) or come from (the
/// user list), as the sheet's dropdowns print them.
class DelegationPersonDto {
  const DelegationPersonDto({required this.id, required this.name});

  factory DelegationPersonDto.fromContact(PayloadDto contact) =>
      DelegationPersonDto(
        id: '${contact.value('id')}',
        name: '${contact.value('full_name')}',
      );

  factory DelegationPersonDto.fromUser(PayloadDto user) => DelegationPersonDto(
    id: '${user.value('id')}',
    name: '${user.value('fullName')}',
  );

  final String id;
  final String name;
}

/// The new-delegation sheet's choices: who, for whom, and the window.
/// Validity and the printed dates are decided here, not in the build.
class DelegationDraftDto {
  const DelegationDraftDto({
    required this.delegateId,
    required this.delegatorId,
    required this.start,
    required this.end,
  });

  final String? delegateId;

  /// Null means myself.
  final String? delegatorId;
  final DateTime? start;
  final DateTime? end;

  bool get valid =>
      delegateId != null &&
      start != null &&
      end != null &&
      end!.isAfter(start!);

  String startLabel(Strings strings) => _label(start, strings);
  String endLabel(Strings strings) => _label(end, strings);

  static String _label(DateTime? date, Strings strings) =>
      date == null ? '-' : formatDateTime(date, isAr: strings.isAr);
}

/// The sheet's two people lists: who a delegation can go to (contacts
/// except the delegator) and who it can come from (users except me).
class DelegationPeopleDto {
  const DelegationPeopleDto({required this.people, required this.delegators});

  factory DelegationPeopleDto.fromLists({
    required List<PayloadDto> contacts,
    required List<PayloadDto> users,
    required String? myId,
    required String? delegatorId,
  }) => DelegationPeopleDto(
    people: [
      for (final contact in contacts)
        if (contact.value('id') != (delegatorId ?? myId))
          DelegationPersonDto.fromContact(contact),
    ],
    delegators: [
      for (final user in users)
        if (user.value('id') != myId) DelegationPersonDto.fromUser(user),
    ],
  );

  final List<DelegationPersonDto> people;
  final List<DelegationPersonDto> delegators;
}
