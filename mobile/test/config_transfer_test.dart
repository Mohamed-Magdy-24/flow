import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/data/repositories/admin_repository_impl.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/config_transfer_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/config_transfer_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/config_transfer_view_dto.dart';

import 'transfer_test_support.dart';

void main() {
  group('configuration transfer (#34)', () {
    test('report DTO carries every entity in web order, zeros filled', () {
      final report = ConfigTransferReportDto.fromPayload(
        const SettingsPayload(PayloadDto(transferReport)),
      );
      expect(report.counts.map((c) => c.entity), configTransferEntities);
      expect(report.counts.first.created, 1);
      expect(report.counts[report.counts.length - 11].entity, 'eta_tax_code');
      expect(report.counts[report.counts.length - 11].created, 4);
      expect(report.counts[report.counts.length - 10].entity, 'role');
      expect(report.counts[report.counts.length - 10].created, 5);
      expect(
        report.counts[report.counts.length - 9].entity,
        'paper_permission',
      );
      expect(report.counts[report.counts.length - 9].created, 6);
      expect(report.counts[report.counts.length - 8].entity, 'delegation');
      expect(report.counts[report.counts.length - 8].created, 7);
      expect(report.counts[report.counts.length - 7].entity, 'access_rule');
      expect(report.counts[report.counts.length - 7].created, 8);
      expect(report.counts[report.counts.length - 6].entity, 'recurring_paper');
      expect(report.counts[report.counts.length - 6].created, 9);
      expect(report.counts[report.counts.length - 5].entity, 'saved_filter');
      expect(report.counts[report.counts.length - 5].created, 10);
      expect(
        report.counts[report.counts.length - 4].entity,
        'outbound_destination',
      );
      expect(report.counts[report.counts.length - 3].entity, 'sod_rule');
      expect(report.counts[report.counts.length - 2].entity, 'notification_prefs');
      expect(report.counts.last.entity, 'department_manager');
      expect(report.counts.last.created, 11);
      expect(report.counts.last.skipped, 3);
      expect(report.pending, isFalse);
      const t = Strings('en');
      final view = ConfigReportViewDto.fromReport(report, t);
      expect(view.title, t('configTransferPreviewTitle'));
      expect(view.rows.first.entityLabel, 'Locations');
      expect(view.rows[view.rows.length - 11].entityLabel, 'ETA tax codes');
      expect(view.rows[view.rows.length - 10].entityLabel, 'Role definitions');
      expect(view.rows[view.rows.length - 9].entityLabel, 'Paper permissions');
      expect(view.rows[view.rows.length - 8].entityLabel, 'Delegations');
      expect(view.rows[view.rows.length - 7].entityLabel, 'Access rules');
      expect(view.rows[view.rows.length - 6].entityLabel, 'Recurring papers');
      expect(view.rows[view.rows.length - 5].entityLabel, 'Saved filters');
      expect(
        view.rows[view.rows.length - 4].entityLabel,
        'Outbound destinations (pending approval)',
      );
      expect(
        view.rows[view.rows.length - 3].entityLabel,
        'Separation-of-duties rules',
      );
      expect(
        view.rows[view.rows.length - 2].entityLabel,
        'Notification quiet hours and mutes',
      );
      expect(view.rows.last.entityLabel, 'Department managers');
      final ar = ConfigReportViewDto.fromReport(report, const Strings('ar'));
      expect(ar.rows[ar.rows.length - 8].entityLabel, 'التفويضات');
      expect(ar.rows[ar.rows.length - 7].entityLabel, 'قواعد الوصول');
      expect(ar.rows[ar.rows.length - 6].entityLabel, 'الأوراق المتكررة');
      expect(ar.rows[ar.rows.length - 5].entityLabel, 'المرشحات المحفوظة');
      expect(ar.rows[ar.rows.length - 2].entityLabel, 'ساعات هدوء التنبيهات وكتمها');
      expect(ar.rows.last.entityLabel, 'مديرو الأقسام');
      expect(view.warnings, ['careful']);
      expect(view.accountsNeedingPassword, ['a@example.com']);
    });

    test('cubit checks a picked file, refuses non-JSON, applies', () async {
      final repo = TransferFakeRepo();
      final notice = NoticeCubit();
      final cubit = ConfigTransferCubit(repo, notice);
      await Future<void>.delayed(Duration.zero);
      expect(cubit.state.history, hasLength(7));
      expect(cubit.state.visibleHistory, hasLength(configHistoryPageSize));
      cubit.toggleShowAll();
      expect(cubit.state.visibleHistory, hasLength(7));

      await cubit.picked('bad.json', 'not json');
      expect(cubit.state.preview, isNull);
      expect(notice.state?.messageKey, 'configTransfer.notJson');
      expect(repo.calls, isEmpty);

      await cubit.picked('flow.json', '{"formatVersion":1}');
      expect(repo.calls, ['import:true']);
      expect(cubit.state.preview?.dryRun, isTrue);
      expect(cubit.state.canApply, isTrue);

      await cubit.apply();
      expect(repo.calls, ['import:true', 'import:false']);
      expect(cubit.state.fileName, isNull);
      expect(cubit.state.preview?.dryRun, isFalse);
      expect(notice.state?.messageKey, 'configTransfer.applied');
      await cubit.close();
      await notice.close();
    });

    test('a widening import held for a checker says pending', () async {
      final repo = TransferFakeRepo()..pendingImport = true;
      final notice = NoticeCubit();
      final cubit = ConfigTransferCubit(repo, notice);
      await cubit.picked('flow.json', '{}');
      await cubit.apply();
      expect(cubit.state.preview, isNull);
      expect(notice.state?.messageKey, 'pendingChanges.submitted');
      await cubit.close();
      await notice.close();
    });

    test('repository uses the web endpoints and decodes the file', () async {
      final api = TransferFakeApi();
      final repo = AdminRepositoryImpl(api);
      expect(await repo.exportConfiguration(), [123, 125]);
      final report = await repo.importConfiguration('{"a":1}', dryRun: true);
      expect(report.dryRun, isTrue);
      expect(api.postedBody, {
        'file': {'a': 1},
        'dryRun': true,
      });
      await repo.configurationTransfers();
      expect(api.paths, [
        '/configuration/export',
        '/configuration/import',
        '/configuration/transfers',
      ]);
      expect(
        () => repo.importConfiguration('nope', dryRun: true),
        throwsFormatException,
      );
    });
  });
}
