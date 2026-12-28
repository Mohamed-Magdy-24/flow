import 'package:flow_mobile/features/settings/domain/entities/delegation.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

const _en = Strings('en');
const _ar = Strings('ar');

void main() {
  group('account DTOs', () {
    test('profile, initial, chips and draft decisions', () {
      final profile = AccountProfileDto.fromMe(
        MeAccount.fromPayload(
          const PayloadDto({
            'fullName': 'Magdy',
            'jobTitle': 'CTO',
            'phone': '0100',
            'publicId': 'FL-1',
            'email': 'm@example.invalid',
            'hasAvatar': true,
            'roles': ['cfo'],
            'typeCodes': ['CDV'],
            'sites': [
              {'id': 's1', 'code': 'BNF'},
              {'id': 's2', 'nameEn': 'South'},
            ],
          }),
        ),
      );
      expect(profile.initial, 'M');
      expect(profile.siteCodes, ['BNF', 'South']);
      expect(profile.roleLabels(_en), [_en('roles.cfo')]);

      const same = ProfileDraftDto(name: ' Magdy ', job: 'CTO', phone: '0100');
      expect(same.validName, isTrue);
      expect(same.isDirtyVs(profile), isFalse);
      const changed = ProfileDraftDto(name: 'Magdy', job: 'CEO', phone: '0100');
      expect(changed.isDirtyVs(profile), isTrue);

      const password = PasswordDraftDto(
        current: 'old',
        next: 'longenough',
        confirm: 'different',
      );
      expect(password.canChange, isFalse);
      expect(password.mismatch, isTrue);
    });

    test('session labels keep both current readings', () {
      final session = AccountSessionDto.fromPayload(
        SettingsPayload(
          const PayloadDto({
            'id': 'x',
            'current': true,
            'startedAt': '2026-12-27T09:00:00',
            'lastActiveAt': 'bad',
          }),
        ),
      );
      expect(session.current, isTrue);
      expect(session.titleLabel(_en), _en('account.thisDevice'));
      expect(session.lastActiveLabelFor(_en), '-');
    });
  });

  group('delegation DTOs', () {
    test('active window decided at now, arrow mirrors in Arabic', () {
      final now = DateTime(2026, 12, 27, 12);
      const window = Delegation(
        id: 'd1',
        delegatorName: 'A',
        delegateName: 'B',
        startsAt: '2026-12-27T09:00:00',
        endsAt: '2026-12-27T18:00:00',
      );
      final delegation = DelegationDto.fromDelegation(
        window,
        now: now,
        strings: _en,
      );
      expect(delegation.active, isTrue);
      expect(delegation.arrowFor(_en), ' → ');
      expect(delegation.arrowFor(_ar), ' ← ');
      final later = DelegationDto.fromDelegation(
        const Delegation(
          id: '',
          delegatorName: '',
          delegateName: '',
          startsAt: '2026-12-28T09:00:00',
          endsAt: '2026-12-28T18:00:00',
        ),
        now: now,
        strings: _en,
      );
      expect(later.active, isFalse);
    });

    test('people lists exclude the delegator and myself', () {
      const me = DelegationPersonDto(id: 'u1', name: 'Me');
      const bee = DelegationPersonDto(id: 'u2', name: 'Bee');
      final lists = DelegationPeopleDto.fromLists(
        contacts: const [me, bee],
        users: const [me, bee],
        myId: 'u1',
        delegatorId: null,
      );
      expect(lists.people, [bee]);
      expect(lists.delegators, [bee]);
    });

    test('draft validity and people from both lists', () {
      final draft = DelegationDraftDto(
        delegateId: 'u2',
        delegatorId: null,
        start: DateTime(2026, 12, 27, 9),
        end: DateTime(2026, 12, 27, 8),
      );
      expect(draft.valid, isFalse);
      expect(draft.startLabel(_en), isNot('-'));
      expect(
        DelegationPersonDto.fromPerson(
          DelegationPerson.fromContact(
            SettingsPayload(const PayloadDto({'id': 'u2', 'full_name': 'Bee'})),
          ),
        ).name,
        'Bee',
      );
      expect(
        DelegationPersonDto.fromPerson(
          DelegationPerson.fromUser(
            SettingsPayload(const PayloadDto({'id': 'u3', 'fullName': 'Cee'})),
          ),
        ).name,
        'Cee',
      );
    });
  });
}
