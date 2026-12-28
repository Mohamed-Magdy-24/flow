import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/access_requests/data/repositories/access_request_repository_impl.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/auth/data/repositories/auth_repository_impl.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';

class _FakeApi extends ApiClient {
  @override
  Future<List<PayloadDto>> registrationDepartments(String server) async => [
    const PayloadDto({
      'id': 'department-1',
      'siteCode': 'Cairo',
      'nameEn': 'Engineering',
      'nameAr': 'الهندسة',
    }),
  ];

  @override
  Future<PayloadDto> getDto(String path) async => const PayloadDto({
    'roles': ['READER'],
    'types': [
      {'code': 'LETTER'},
    ],
    'sites': [
      {'id': 'site-1'},
    ],
    'capabilities': [
      {'key': 'report'},
    ],
  });
}

void main() {
  test('registration departments parse at the repository boundary', () async {
    final departments = await AuthRepositoryImpl(_FakeApi())
        .departments('server');
    expect(departments.single.id, 'department-1');
    expect(departments.single.siteCode, 'Cairo');
    expect(departments.single.nameEn, 'Engineering');
    expect(departments.single.nameAr, 'الهندسة');
  });

  test('access options parse at the repository boundary', () async {
    final options = await AccessRequestRepositoryImpl(_FakeApi()).options();
    expect(options.roles, ['READER']);
    expect(options.types, [
      AccessTypeOption.fromPayload(const PayloadDto({'code': 'LETTER'})),
    ]);
    expect(options.sites.single.id, 'site-1');
    expect(options.capabilities, [
      AccessCapabilityOption.fromPayload(const PayloadDto({'key': 'report'})),
    ]);
  });

  test('home dashboard and recent rows round trip through JSON', () {
    final dashboard = HomeDashboardData.fromPayload(
      const PayloadDto({'byMonth': <PayloadDto>[]}),
    );
    expect(
      HomeDashboardData.fromPayload(PayloadDto(dashboard.toJson())),
      dashboard,
    );
    final recent = RecentDocumentRow.fromPayload(
      const PayloadDto({'id': 'document-1'}),
    );
    expect(RecentDocumentRow.fromPayload(PayloadDto(recent.toJson())), recent);
  });
}
