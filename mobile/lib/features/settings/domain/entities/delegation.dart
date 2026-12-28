import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// One delegation as the server sent it: who approves for whom, and the
/// window it covers. The stamps stay as sent; whether it is live at a
/// given moment and how the window prints are presentation decisions.
final class Delegation {
  const Delegation({
    required this.id,
    required this.delegatorName,
    required this.delegateName,
    required this.startsAt,
    required this.endsAt,
  });

  factory Delegation.fromPayload(SettingsPayload payload) => Delegation(
    id: '${payload.value('id')}',
    delegatorName: '${payload.value('delegatorName')}',
    delegateName: '${payload.value('delegateName')}',
    startsAt: payload.value('startsAt'),
    endsAt: payload.value('endsAt'),
  );

  final String id;
  final String delegatorName;
  final String delegateName;
  final Object? startsAt;
  final Object? endsAt;
}

/// A person a delegation can go to (the contact list) or come from (the
/// user list); the two lists name the person differently.
final class DelegationPerson {
  const DelegationPerson({required this.id, required this.name});

  factory DelegationPerson.fromContact(SettingsPayload payload) =>
      DelegationPerson(
        id: '${payload.value('id')}',
        name: '${payload.value('full_name')}',
      );

  factory DelegationPerson.fromUser(SettingsPayload payload) =>
      DelegationPerson(
        id: '${payload.value('id')}',
        name: '${payload.value('fullName')}',
      );

  final String id;
  final String name;
}
