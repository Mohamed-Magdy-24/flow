import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/access_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_list_cubit.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/features/home/presentation/cubit/home_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';

late List<String> lines;

void main() {
  setUp(() {
    lines = [];
    FlowErrorLog.sink = lines.add;
  });
  tearDown(() => FlowErrorLog.sink = debugPrint);

  test(
    'ArchiveListCubit search retargets; refresh repeats the same query',
    () async {
      final repo = _Archive();
      final notice = NoticeCubit();
      final cubit = ArchiveListCubit(repo, notice);
      await pumpEventQueue();
      await cubit.search(const ArchiveQuery(text: '  contract ', siteId: 's1'));
      await cubit.refresh();
      expect(repo.queries, [
        ('', null),
        ('contract', 's1'),
        ('contract', 's1'),
      ]);
      await cubit.close();
      await notice.close();
    },
  );

  test('HomeCubit failure is a ResourceFailed, not a throw', () async {
    final cubit = HomeCubit(_Home(), approver: true, dashboards: false);
    await pumpEventQueue();
    expect(
      (cubit.state as ResourceFailed<HomeSummary>).failure,
      isA<ServerFailure>(),
    );
    await cubit.close();
  });

  test('UsersCubit side lists fall back to empty and are logged', () async {
    final cubit = UsersCubit(_Admin(), includeDisabled: false);
    await pumpEventQueue();
    expect(
      (cubit.state as ResourceLoaded<List<SettingsUserDto>>).data.length,
      1,
    );
    expect(await cubit.sites, isEmpty);
    expect(await cubit.depts, isEmpty);
    expect(
      lines.any(
        (l) =>
            l.contains('level=swallowed') && l.contains('source=users:sites'),
      ),
      isTrue,
    );
    expect(lines.any((l) => l.contains('source=users:departments')), isTrue);
    await cubit.close();
  });

  test('AuthCubit restore failure signs out and is logged', () async {
    final cubit = AuthCubit(_Auth());
    await cubit.restore();
    expect(cubit.state, AuthStatus.signedOut);
    expect(
      lines.any(
        (l) =>
            l.contains('level=swallowed') && l.contains('source=auth:restore'),
      ),
      isTrue,
    );
    await cubit.close();
  });
}

class _Archive implements ArchiveRepository {
  final queries = <(String?, String?)>[];
  @override
  Future<List<ArchiveRecordDto>> search({
    String? query,
    String? siteId,
    String? type,
    String? dateFrom,
    String? dateTo,
    bool mine = false,
    bool? hasFiles,
    String? sort,
  }) async {
    queries.add((query, siteId));
    return const [];
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Home implements HomeRepository {
  @override
  String? activeSite;
  @override
  Future<HomeSummary> summary({
    required bool approver,
    required bool dashboards,
  }) async => throw ApiException(503);
}

class _Admin implements AdminRepository {
  @override
  Future<List<SettingsUserDto>> users({bool includeDisabled = false}) async => [
    SettingsUserDto.fromPayload(const PayloadDto({'id': 'u1'})),
  ];
  @override
  Future<List<SiteDto>> sites() async => throw ApiException(500);
  @override
  Future<AccessOptionsData> accessOptions() async => throw ApiException(500);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Auth implements AuthRepository {
  @override
  Future<bool> restore() async => throw ApiException(401);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
