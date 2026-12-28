import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/data/repositories/admin_repository_impl.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/eta_settings_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/roles_admin_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_settings_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_tax_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/role_draft_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/roles_admin_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/roles_admin_view_dto.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_capabilities_dto.dart';

import 'roles_eta_fake_api.dart';
import 'roles_eta_test_support.dart';

PayloadDto bodyOf(Object? payload) => PayloadDto.fromDynamic(payload);

void main() {
  group('roles administration', () {
    test('row, badges and strict payloads mirror the web screen', () {
      final role = RoleRecordDto.fromPayload(
        const SettingsPayload(PayloadDto(roleRow)),
      );
      const en = Strings('en');
      final row = RoleRowDto.fromRole(role, en);
      expect(row.name, 'Auditor');
      expect(row.badges, contains(en('rolesAdmin.flag.allSites')));
      expect(row.badges, contains(en('rolesAdmin.claim.factory')));
      expect(RoleRowDto.fromRole(role, const Strings('ar')).name, 'مراجع');

      const draft = RoleDraftDto.blank();
      expect(draft.valid, isFalse);
      final created = draft.copyWith(
        code: 'Shift_Lead',
        nameEn: 'Shift lead',
        nameAr: 'مشرف وردية',
        capabilities: {'archive.view'},
      );
      expect(created.valid, isTrue);
      expect(bodyOf(created.createPayload).string('code'), 'shift_lead');
      expect(bodyOf(created.createPayload).keys, isNot(contains('active')));
      final edited = role.draft.copyWith(active: false);
      expect(bodyOf(edited.updatePayload).value('active'), isFalse);
      expect(bodyOf(edited.updatePayload).keys, isNot(contains('code')));
      expect(bodyOf(edited.updatePayload).value('allSites'), isTrue);
    });

    test('cubit loads catalogue groups and reports a held save', () async {
      final repo = CatalogFakeRepo()..pendingRoleSave = true;
      final notice = NoticeCubit();
      final cubit = RolesAdminCubit(repo, CatalogFakeProfile(), notice);
      final loaded = await cubit.stream.firstWhere(
        (state) => state is ResourceLoaded<RolesAdminDataDto>,
      );
      final data = (loaded as ResourceLoaded<RolesAdminDataDto>).data;
      expect(data.roles.single.code, 'auditor');
      expect(data.groups.single.areaWire, 'archive');
      expect(
        data.groups.single.items.single.key,
        'archive.view',
        reason: 'unenforced capabilities are not offered, as on web',
      );
      expect(await cubit.save(data.roles.single.draft), isTrue);
      expect(repo.calls, contains('updateRole'));
      expect(notice.state?.messageKey, 'pendingChanges.submitted');
      await cubit.close();
      await notice.close();
    });

    test('repository uses the web role endpoints', () async {
      final api = CatalogFakeApi();
      final repo = AdminRepositoryImpl(api);
      expect((await repo.roles()).single.holderCount, 3);
      const draft = RoleDraftDto.blank();
      final pending = await repo.createRole(
        draft.copyWith(code: 'lead', nameEn: 'Lead', nameAr: 'قائد'),
      );
      expect(pending?.requestId, 'req-7');
      await repo.updateRole(
        RoleRecordDto.fromPayload(const SettingsPayload(PayloadDto(roleRow)))
            .draft,
      );
      expect(api.calls, ['GET /roles', 'POST /roles', 'PUT /roles/auditor']);
    });
  });

  test('drawer gates and routes match the web settings paths', () {
    final granted = ShellCapabilitiesDto.fromValues(const {
      'manageUserRoles': true,
      'etaSettings': true,
    });
    expect(granted.manageUserRoles, isTrue);
    expect(granted.etaSettings, isTrue);
    expect(const ShellCapabilitiesDto.empty().etaSettings, isFalse);
    expect(FlowRoute.rolesAdmin.path, '/settings/roles');
    expect(FlowRoute.etaSettings.path, '/settings/e-invoicing');
  });

  group('ETA settings', () {
    test('profile draft keeps floor/room and the secret write-only', () {
      final profile = EtaProfileDto.fromPayload(
        const SettingsPayload(PayloadDto(etaProfileRow)),
      );
      expect(profile.hasClientSecret, isTrue);
      expect(profile.draft.floor, '2');
      expect(profile.draft.room, '5');
      expect(profile.draft.valid(hasClientSecret: true), isTrue);
      final payload = bodyOf(profile.draft.payload);
      expect(payload.keys, isNot(contains('clientSecret')));
      expect(payload.dto('address').string('floor'), '2');
      final rotated = profile.draft.copyWith(clientSecret: 'new-secret');
      expect(bodyOf(rotated.payload).string('clientSecret'), 'new-secret');
      final unconfigured = EtaProfileDto.fromPayload(
        const SettingsPayload(
          PayloadDto({'configured': false, 'siteId': 's2'}),
        ),
      );
      expect(unconfigured.draft.branchId, '0');
      expect(unconfigured.draft.valid(hasClientSecret: false), isFalse);
    });

    test(
      'cubit loads first factory, switches, saves and clears secret',
      () async {
        final repo = CatalogFakeRepo();
        final notice = NoticeCubit();
        final cubit = EtaSettingsCubit(repo, notice);
        await cubit.stream.firstWhere((state) => !state.loading);
        expect(cubit.state.siteId, 's1');
        expect(cubit.state.taxCodes.single.rateLabel, '14.00%');
        cubit.updateDraft((d) => d.copyWith(clientSecret: 'typed-secret'));
        await cubit.saveProfile();
        expect(repo.savedProfile?.clientSecret, 'typed-secret');
        expect(cubit.state.draft.clientSecret, isEmpty);
        expect(notice.state?.messageKey, 'eta.saved');

        cubit.updateTaxDraft(
          (d) => d.copyWith(nameEn: 'VAT', nameAr: 'قيمة مضافة'),
        );
        await cubit.saveTaxCode();
        expect(bodyOf(repo.savedTax?.payload).value('rate'), 14);
        expect(cubit.state.taxDraft.nameEn, isEmpty);
        await cubit.deleteTaxCode(cubit.state.taxCodes.single);
        expect(repo.deletedTax?.code, 'T1');
        expect(notice.state?.messageKey, 'eta.removed');

        await cubit.selectSite('s2');
        expect(cubit.state.siteId, 's2');
        expect(repo.calls, contains('profile:s2'));
        await cubit.close();
        await notice.close();
      },
    );

    test('repository uses the web ETA endpoints', () async {
      final api = CatalogFakeApi();
      final repo = AdminRepositoryImpl(api);
      final profile = await repo.etaProfile('s1');
      await repo.saveEtaProfile('s1', profile.draft);
      expect((await repo.etaTaxCodes('s1')).single.subtype, 'V009');
      await repo.saveEtaTaxCode(
        's1',
        const EtaTaxDraftDto.blank().copyWith(nameEn: 'VAT', nameAr: 'ضريبة'),
      );
      await repo.deleteEtaTaxCode(
        's1',
        const EtaTaxCodeDto(
          code: 'T1',
          subtype: '',
          nameEn: 'VAT',
          nameAr: 'ضريبة',
          rate: 14,
          active: true,
        ),
      );
      expect(api.calls, [
        'GET /eta/profile?siteId=s1',
        'PUT /eta/profile?siteId=s1',
        'GET /eta/tax-codes?siteId=s1',
        'PUT /eta/tax-codes?siteId=s1',
        'DELETE /eta/tax-codes/T1?siteId=s1',
      ]);
    });
  });
}
