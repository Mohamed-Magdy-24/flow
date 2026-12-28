import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/data/repositories/admin_repository_impl.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/paper_permissions_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_view_dto.dart';

import 'transfer_test_support.dart';

void main() {
  group('paper permissions (#34)', () {
    test('overview, summary and editor mirror the web screen', () {
      final overview = PaperPermissionsOverviewDto.fromPayload(
        const SettingsPayload(PayloadDto(paperOverview)),
      );
      const t = Strings('en');
      final row = PaperPersonRowDto.fromPerson(
        overview.users.first,
        overview,
        t,
      );
      expect(row.factoriesLabel, 'BNF · RNF');
      expect(row.summaryLabel, contains('BNF:'));
      expect(row.summaryLabel, contains('→RNF'));
      final empty = PaperPersonRowDto.fromPerson(
        overview.users.last,
        overview,
        t,
      );
      expect(empty.factoriesLabel, '—');
      expect(empty.summaryLabel, t('paperNone'));

      final editor = PaperEditorViewDto.fromDraft(
        person: overview.users.first,
        overview: overview,
        tickedKeys: {
          for (final grant in overview.users.first.grants) grant.key,
        },
        strings: t,
      );
      expect(editor.groups, hasLength(2));
      expect(editor.groups.first.siteOptions.single.checked, isTrue);
      expect(
        editor.groups.first.routeGroups.single.options.single.checked,
        isTrue,
      );
      expect(editor.groups.first.routeGroups.single.label, contains('BNF'));
      final noFactory = PaperEditorViewDto.fromDraft(
        person: overview.users.last,
        overview: overview,
        tickedKeys: const {},
        strings: t,
      );
      expect(noFactory.hasFactories, isFalse);
    });

    test('draft toggles by grant identity and save reports pending', () async {
      final repo = TransferFakeRepo()..pendingSave = true;
      final notice = NoticeCubit();
      final cubit = PaperPermissionsCubit(repo, notice);
      await cubit.stream.firstWhere((s) => s is ResourceLoaded);
      final draft = PaperGrantDraftCubit(const []);
      const grant = PaperGrantDto(
        permission: 'papers.create',
        siteId: 's1',
        counterpartSiteId: null,
      );
      draft.toggle(grant, true);
      expect(draft.grants, [grant]);
      expect(await cubit.save('u1', draft.grants), isTrue);
      expect(repo.savedGrants!.single.toPayload(), {
        'permission': 'papers.create',
        'siteId': 's1',
        'counterpartSiteId': null,
      });
      expect(notice.state?.messageKey, 'pendingChanges.submitted');
      draft.toggle(grant, false);
      expect(draft.grants, isEmpty);
      await draft.close();
      await cubit.close();
      await notice.close();
    });

    test('repository uses the web endpoints, pending outcome parsed', () async {
      final api = TransferFakeApi();
      final repo = AdminRepositoryImpl(api);
      final overview = await repo.paperPermissions();
      expect(overview.users, hasLength(2));
      final pending = await repo.savePaperPermissions('u1', const []);
      expect(pending?.requestId, 'req-3');
      expect(api.paths, [
        '/access/paper-permissions',
        '/access/users/u1/paper-permissions',
      ]);
    });
  });
}
