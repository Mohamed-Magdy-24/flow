import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/domain/role_detail_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/users_screen_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

void main() {
  group('SettingsUserDto', () {
    test('parses a full person for the capabilities route', () {
      const payload = PayloadDto({
        'id': 'u5',
        'fullName': 'New Nadia',
        'email': 'nadia@example.com',
        'status': 'disabled',
        'roleCodes': ['standard_user'],
        'siteIds': ['s1'],
        'typeCodes': ['CDV', 'INV'],
        'departmentId': 'd1',
      });
      final user = SettingsUserDto.fromPayload(payload);
      expect(user.id, 'u5');
      expect(user.status, UserAccountStatus.disabled);
      expect(user.status!.labelKey, 'g.suspended');
      expect(user.hasTypes, isTrue);
      expect(user.typeCodesLabel, 'CDV · INV');
      expect(user.email, 'nadia@example.com');
      expect(user.roleCodes, ['standard_user']);
      expect(user.siteIds, ['s1']);
      expect(user.showAccountActions('u5'), isFalse);
      expect(user.showAccountActions('u9'), isTrue);
      expect(user.showAccountActions(null), isTrue);
    });

    test('missing fields stay empty, never the text null, and no badge', () {
      final user = SettingsUserDto.fromPayload(const PayloadDto.empty());
      expect(user.fullName, '');
      expect(user.email, '');
      expect(user.status, isNull);
      expect(user.roleCodes, isEmpty);
      expect(user.hasTypes, isFalse);
      expect(user.departmentId, isNull);
    });

    test('any present status other than disabled reads as active', () {
      final user = SettingsUserDto.fromPayload(
        const PayloadDto({'status': 'active'}),
      );
      expect(user.status, UserAccountStatus.active);
    });
  });

  group('option DTOs', () {
    test('site and type labels follow the language, code alone if unnamed', () {
      final site = SettingsSiteDto.fromSite(
        SiteDto.fromJson(
          const PayloadDto({
            'id': 's1',
            'code': 'F1',
            'nameEn': 'Factory 1',
            'nameAr': 'مصنع ١',
          }),
        ),
      );
      expect(site.labelFor(false), 'F1 · Factory 1');
      expect(site.labelFor(true), 'F1 · مصنع ١');
      final unnamed = SettingsSiteDto.fromSite(
        SiteDto.fromJson(const PayloadDto({'id': 's2', 'code': 'F2'})),
      );
      expect(unnamed.labelFor(false), 'F2');
      final type = SettingsTypeOptionDto.fromPayload(
        SettingsPayload(
          const PayloadDto({'code': 'CDV', 'nameEn': 'Cash Voucher'}),
        ),
      );
      expect(type.labelFor(false), 'CDV · Cash Voucher');
      expect(type.labelFor(true), 'CDV');
    });
  });

  group('UsersScreenDto', () {
    const catalog = ['standard_user', 'cfo'];
    const details = [
      RoleDetailDto(code: 'standard_user'),
      RoleDetailDto(code: 'cfo', adminGrantOnly: true, topApprover: true),
    ];

    test('grant-only roles hide without users.delete, show with it', () {
      final without = UsersScreenDto.fromAccess(
        effective: const EffectiveCapabilitiesDto({'manageUserRoles': true}),
        roleCatalog: catalog,
        roleDetails: details,
        fallbackRoleDetails: const [],
      );
      expect(without.visibleRoles, ['standard_user']);
      expect(without.canManageRoles, isTrue);
      expect(without.includeDisabled, isFalse);
      final withDelete = UsersScreenDto.fromAccess(
        effective: const EffectiveCapabilitiesDto({
          'users.delete': true,
          'users.suspend': true,
          'users.resetPassword': true,
          'security.sessions': true,
        }),
        roleCatalog: catalog,
        roleDetails: details,
        fallbackRoleDetails: const [],
      );
      expect(withDelete.visibleRoles, catalog);
      expect(withDelete.includeDisabled, isTrue);
      expect(withDelete.canSuspend, isTrue);
      expect(withDelete.canResetPassword, isTrue);
      expect(withDelete.canEndSessions, isTrue);
    });

    test('empty catalogue details fall back to the seeded flags', () {
      final dto = UsersScreenDto.fromAccess(
        effective: const EffectiveCapabilitiesDto.empty(),
        roleCatalog: catalog,
        roleDetails: const [],
        fallbackRoleDetails: details,
      );
      expect(dto.visibleRoles, ['standard_user']);
    });
  });

  group('NewUserDraft', () {
    NewUserDraft draft({
      String name = 'Khaled Keeper',
      String email = 'khaled@example.com',
      String password = 'secret123',
      Set<String> roles = const {'standard_user'},
      Set<String> sites = const {},
      String? departmentId,
    }) => NewUserDraft(
      name: name,
      email: email,
      password: password,
      roleCodes: roles,
      siteIds: sites,
      departmentId: departmentId,
    );

    test('validity follows name, email, password and one role', () {
      expect(draft().isValid, isTrue);
      expect(draft(name: ' K ').isValid, isFalse);
      expect(draft(email: 'khaled.example.com').isValid, isFalse);
      expect(draft(password: 'short').isValid, isFalse);
      expect(draft(roles: const {}).isValid, isFalse);
    });

    test('payload trims, and omits empty department and sites', () {
      final body = draft(
        name: '  Khaled Keeper ',
        email: ' k@x.com ',
      ).toPayload();
      expect(body['fullName'], 'Khaled Keeper');
      expect(body['email'], 'k@x.com');
      expect(body.containsKey('departmentId'), isFalse);
      expect(body.containsKey('siteIds'), isFalse);
      final full = draft(sites: {'s1'}, departmentId: 'd1').toPayload();
      expect(full['siteIds'], ['s1']);
      expect(full['departmentId'], 'd1');
    });
  });
}
