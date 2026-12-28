import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/config_transfer_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_dto.dart';

const transferReport = {
  'dryRun': true,
  'checksum': 'abc',
  'counts': {
    'factory': {'created': 1, 'updated': 2, 'unchanged': 3, 'skipped': 0},
    'eta_tax_code': {'created': 4, 'updated': 0, 'unchanged': 0, 'skipped': 1},
    'role': {'created': 5, 'updated': 1, 'unchanged': 2, 'skipped': 0},
    'paper_permission': {
      'created': 6,
      'updated': 0,
      'unchanged': 7,
      'skipped': 1,
    },
    'delegation': {'created': 7, 'updated': 0, 'unchanged': 1, 'skipped': 0},
    'access_rule': {'created': 8, 'updated': 0, 'unchanged': 2, 'skipped': 0},
    'recurring_paper': {'created': 9, 'updated': 0, 'unchanged': 3, 'skipped': 0},
    'saved_filter': {'created': 10, 'updated': 0, 'unchanged': 4, 'skipped': 0},
    'department_manager': {'created': 11, 'updated': 1, 'unchanged': 2, 'skipped': 3},
  },
  'warnings': ['careful'],
  'accountsNeedingPassword': ['a@example.com'],
};

const paperOverview = {
  'kinds': [
    {'code': 'papers.create', 'direction': 'site', 'position': 1},
    {'code': 'papers.send', 'direction': 'route', 'position': 2},
  ],
  'sites': [
    {'id': 's1', 'code': 'BNF', 'nameEn': 'North', 'nameAr': 'الشمال'},
    {'id': 's2', 'code': 'RNF', 'nameEn': 'South', 'nameAr': 'الجنوب'},
  ],
  'users': [
    {
      'id': 'u1',
      'publicId': 'P-1',
      'fullName': 'Sara',
      'siteIds': ['s1', 's2'],
      'grants': [
        {
          'permission': 'papers.create',
          'siteId': 's1',
          'counterpartSiteId': null,
          'siteCode': 'BNF',
          'counterpartSiteCode': null,
        },
        {
          'permission': 'papers.send',
          'siteId': 's1',
          'counterpartSiteId': 's2',
          'siteCode': 'BNF',
          'counterpartSiteCode': 'RNF',
        },
      ],
    },
    {
      'id': 'u2',
      'publicId': 'P-2',
      'fullName': 'Omar',
      'siteIds': <String>[],
      'grants': <Object>[],
    },
  ],
};

class TransferFakeRepo implements AdminRepository {
  bool pendingImport = false;
  bool pendingSave = false;
  List<PaperGrantDto>? savedGrants;
  final calls = <String>[];

  @override
  Future<List<ConfigTransferRowDto>> configurationTransfers() async => [
    for (var i = 0; i < 7; i++)
      ConfigTransferRowDto(
        id: '$i',
        kind: 'export',
        status: 'applied',
        checksum: '0123456789abcdef',
        actorName: 'Sara',
        at: '2026-12-28T10:00:00Z',
      ),
  ];

  @override
  Future<List<int>> exportConfiguration() async => [123, 125];

  @override
  Future<ConfigTransferReportDto> importConfiguration(
    String fileText, {
    required bool dryRun,
  }) async {
    calls.add('import:$dryRun');
    return ConfigTransferReportDto.fromPayload(
      SettingsPayload(
        PayloadDto({
          ...transferReport,
          'dryRun': dryRun,
          if (!dryRun && pendingImport) ...{
            'status': 'pending',
            'privilegeChangeRequestId': 'req-1',
          },
        }),
      ),
    );
  }

  @override
  Future<PaperPermissionsOverviewDto> paperPermissions() async =>
      PaperPermissionsOverviewDto.fromPayload(
        const SettingsPayload(PayloadDto(paperOverview)),
      );

  @override
  Future<PendingOutcome?> savePaperPermissions(
    String userId,
    List<PaperGrantDto> grants,
  ) async {
    savedGrants = grants;
    return pendingSave
        ? const PendingOutcome(requestId: 'req-2', diff: [])
        : null;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class TransferFakeApi extends ApiClient {
  final paths = <String>[];
  Object? postedBody;

  @override
  Future<List<int>> download(
    String path, {
    bool retried = false,
    int attempt = 1,
  }) async {
    paths.add(path);
    return [123, 125];
  }

  @override
  Future<PayloadDto> postDto(
    String path,
    Object body, {
    String? idempotencyKey,
  }) async {
    paths.add(path);
    postedBody = body;
    return const PayloadDto(transferReport);
  }

  @override
  Future<PayloadDto> getDto(String path) async {
    paths.add(path);
    return PayloadDto(
      path.contains('paper') ? paperOverview : {'items': <Object>[]},
    );
  }

  @override
  Future<PayloadDto> putDto(String path, Object body) async {
    paths.add(path);
    postedBody = body;
    return const PayloadDto({
      'status': 'pending',
      'privilegeChangeRequestId': 'req-3',
    });
  }
}
