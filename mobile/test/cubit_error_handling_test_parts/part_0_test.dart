import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_list_cubit.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/features/home/presentation/cubit/home_cubit.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/contacts_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/delegations_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/notification_prefs_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';

/// Captured structured log lines for one test.
late List<String> lines;

void main() {
  setUp(() {
    lines = [];
    FlowErrorLog.sink = lines.add;
  });
  tearDown(() => FlowErrorLog.sink = debugPrint);

  group('ResourceCubit', () {
    test(
      'auto-loads, reload repeats, failure becomes state without throwing',
      () async {
        var calls = 0;
        final cubit = ResourceCubit<int>(() async {
          calls++;
          if (calls == 2) throw ApiException(500);
          return calls;
        });
        await pumpEventQueue();
        expect((cubit.state as ResourceLoaded<int>).data, 1);
        await cubit.reload();
        final failed = cubit.state as ResourceFailed<int>;
        expect(failed.failure, isA<ServerFailure>());
        await cubit.reload();
        expect((cubit.state as ResourceLoaded<int>).data, 3);
        await cubit.close();
      },
    );

    test(
      'load returns the value and rethrows, state still carries the failure',
      () async {
        final cubit = ResourceCubit<int>(
          () async => throw ApiException(429),
          autoLoad: false,
        );
        expect(cubit.state, isA<ResourceLoading<int>>());
        await expectLater(cubit.load(), throwsA(isA<ApiException>()));
        expect(
          (cubit.state as ResourceFailed<int>).failure,
          isA<RateLimitedFailure>(),
        );
        await cubit.close();
      },
    );

    test(
      'retarget changes what reload asks for; reload after close is a no-op',
      () async {
        final cubit = ResourceCubit<String>(() async => 'first');
        await pumpEventQueue();
        cubit.retarget(() async => 'second');
        await cubit.reload();
        expect((cubit.state as ResourceLoaded<String>).data, 'second');
        await cubit.close();
        await cubit.reload();
      },
    );
  });
}

class _Insight implements InsightRepository {
  final years = <int>[];
  @override
  Future<List<JsonMap>> budgets(int year) async {
    years.add(year);
    return [
      {'year': year},
    ];
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Messaging implements MessagingRepository {
  var calls = 0;
  @override
  Future<List<JsonMap>> contacts() async {
    calls++;
    throw ApiException(500);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Collaboration implements CollaborationRepository {
  var listCalls = 0;
  @override
  Future<List<JsonMap>> delegations() async {
    listCalls++;
    return [];
  }

  @override
  Future<void> deleteDelegation(String id) async => throw ApiException(500);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Profile implements ProfileRepository {
  @override
  Future<Set<String>> mutedEvents() async => {'paid'};
  @override
  Future<void> setEventMuted(String event, bool muted) async =>
      throw ApiException(500);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Archive implements ArchiveRepository {
  final queries = <(String?, String?)>[];
  @override
  Future<JsonMap> search({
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
    return {'items': []};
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
  Future<List<JsonMap>> users({bool includeDisabled = false}) async => [
    {'id': 'u1'},
  ];
  @override
  Future<List<JsonMap>> sites() async => throw ApiException(500);
  @override
  Future<JsonMap> accessOptions() async => throw ApiException(500);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Auth implements AuthRepository {
  @override
  Future<bool> restore() async => throw ApiException(401);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
