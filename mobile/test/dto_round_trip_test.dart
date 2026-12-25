import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/data/dtos/access_options_dto.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/auth/data/dtos/department_dto.dart';
import 'package:flow_mobile/features/auth/domain/entities/department.dart';
import 'package:flow_mobile/features/home/data/dtos/home_summary_dto.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';

void main() {
  test('department DTO round trips through JSON and entity', () {
    const entity = Department(
      id: 'department-1',
      siteCode: 'Cairo',
      nameEn: 'Engineering',
      nameAr: 'الهندسة',
    );
    final dto = DepartmentDto.fromEntity(entity);
    final roundTrip = DepartmentDto.fromJson(dto.toJson()).toEntity();
    expect(roundTrip.id, entity.id);
    expect(roundTrip.siteCode, entity.siteCode);
    expect(roundTrip.nameEn, entity.nameEn);
    expect(roundTrip.nameAr, entity.nameAr);
  });

  test('access options DTO round trips through JSON and entity', () {
    const entity = AccessOptions(
      roles: ['READER'],
      types: <JsonMap>[
        {'code': 'LETTER'},
      ],
      sites: <JsonMap>[
        {'id': 'site-1'},
      ],
      capabilities: <JsonMap>[
        {'key': 'report'},
      ],
    );
    final dto = AccessOptionsDto.fromEntity(entity);
    final roundTrip = AccessOptionsDto.fromJson(dto.toJson()).toEntity();
    expect(roundTrip.roles, entity.roles);
    expect(roundTrip.types, entity.types);
    expect(roundTrip.sites, entity.sites);
    expect(roundTrip.capabilities, entity.capabilities);
  });

  test('home summary DTO round trips through JSON and entity', () {
    const entity = HomeSummary(
      awaiting: 2,
      review: 3,
      returned: 1,
      dashboard: <String, dynamic>{'byMonth': <JsonMap>[]},
      recent: <JsonMap>[
        {'id': 'document-1'},
      ],
    );
    final dto = HomeSummaryDto.fromEntity(entity);
    final roundTrip = HomeSummaryDto.fromJson(dto.toJson()).toEntity();
    expect(roundTrip.awaiting, entity.awaiting);
    expect(roundTrip.review, entity.review);
    expect(roundTrip.returned, entity.returned);
    expect(roundTrip.dashboard, entity.dashboard);
    expect(roundTrip.recent, entity.recent);
  });
}
