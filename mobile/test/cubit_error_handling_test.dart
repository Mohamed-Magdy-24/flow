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
    test('auto-loads, reload repeats, failure becomes state without throwing', () async {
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
    });

    test('load returns the value and rethrows, state still carries the failure', () async {
      final cubit = ResourceCubit<int>(() async => throw ApiException(429), autoLoad: false);
      expect(cubit.state, isA<ResourceLoading<int>>());
      await expectLater(cubit.load(), throwsA(isA<ApiException>()));
      expect((cubit.state as ResourceFailed<int>).failure, isA<RateLimitedFailure>());
      await cubit.close();
    });

    test('retarget changes what reload asks for; reload after close is a no-op', () async {
      final cubit = ResourceCubit<String>(() async => 'first');
      await pumpEventQueue();
      cubit.retarget(() async => 'second');
      await cubit.reload();
      expect((cubit.state as ResourceLoaded<String>).data, 'second');
      await cubit.close();
      await cubit.reload();
    });
  });

  group('error reporting', () {
    test('describe never logs a server body', () {
      final text = FlowErrorLog.describe(
          ApiException(403, {'error': {'code': 'forbidden', 'detail': 'secret-value'}}));
      expect(text, contains('status=403'));
      expect(text, contains('code=forbidden'));
      expect(text, isNot(contains('secret-value')));
    });

    test('BlocObserver logs an error escaping a cubit', () async {
      final previous = Bloc.observer;
      Bloc.observer = const FlowBlocObserver();
      addTearDown(() => Bloc.observer = previous);
      final cubit = ResourceCubit<int>(() async => 1);
      const FlowBlocObserver().onError(cubit, StateError('boom'), StackTrace.current);
      expect(lines.any((l) => l.contains('level=error') && l.contains('bloc:ResourceCubit<int>') && l.contains('boom')), isTrue);
      await cubit.close();
    });

    test('installErrorReporting wires framework and platform hooks', () {
      final previousObserver = Bloc.observer;
      final previousFlutter = FlutterError.onError;
      final previousPlatform = PlatformDispatcher.instance.onError;
      addTearDown(() {
        Bloc.observer = previousObserver;
        FlutterError.onError = previousFlutter;
        PlatformDispatcher.instance.onError = previousPlatform;
      });
      FlutterError.onError = (_) {};
      installErrorReporting();
      expect(Bloc.observer, isA<FlowBlocObserver>());
      FlutterError.onError!(FlutterErrorDetails(exception: StateError('frame')));
      expect(lines.any((l) => l.contains('source=flutter') && l.contains('frame')), isTrue);
      expect(PlatformDispatcher.instance.onError!(StateError('plat'), StackTrace.current), isTrue);
      expect(lines.any((l) => l.contains('source=platform') && l.contains('plat')), isTrue);
    });
  });

  group('NoticeCubit', () {
    test('fail maps the failure and repeats still fire via serial', () async {
      final notice = NoticeCubit();
      notice.fail(ApiException(401));
      final first = notice.state!;
      expect(first.failure, isA<SessionEndedFailure>());
      notice.fail(ApiException(401));
      expect(notice.state!.serial, greaterThan(first.serial));
      notice.show('saved', args: {'count': '2'});
      expect(notice.state!.messageKey, 'saved');
      expect(notice.state!.args['count'], '2');
      await notice.close();
    });
  });

  group('feature cubits on ResourceCubit', () {
    test('BudgetsCubit moveYear re-reads the new year and reload repeats it', () async {
      final repo = _Insight();
      final cubit = BudgetsCubit(repo, 2026);
      await pumpEventQueue();
      await cubit.moveYear(1);
      expect(repo.years, [2026, 2027]);
      await cubit.reload();
      expect(repo.years, [2026, 2027, 2027]);
      await cubit.close();
    });

    test('ContactsCubit waits for load, then rethrows with failed state', () async {
      final repo = _Messaging();
      final cubit = ContactsCubit(repo);
      await pumpEventQueue();
      expect(repo.calls, 0);
      await expectLater(cubit.load(), throwsA(isA<ApiException>()));
      expect(cubit.state, isA<ResourceFailed<List<JsonMap>>>());
      await cubit.close();
    });

    test('DelegationsCubit without manage rights loads empty without asking; delete failure notices', () async {
      final repo = _Collaboration();
      final notice = NoticeCubit();
      final cubit = DelegationsCubit(repo, notice, canManage: false);
      await pumpEventQueue();
      expect((cubit.state as ResourceLoaded<List<JsonMap>>).data, isEmpty);
      expect(repo.listCalls, 0);
      await cubit.delete('g1');
      expect(notice.state!.failure, isA<ServerFailure>());
      await cubit.close();
      await notice.close();
    });

    test('NotificationPrefsCubit rolls a failed toggle back and notices', () async {
      final notice = NoticeCubit();
      final cubit = NotificationPrefsCubit(_Profile(), notice);
      await pumpEventQueue();
      expect((cubit.state as ResourceLoaded<Set<String>>).data, {'paid'});
      await cubit.toggle('paid', false);
      expect((cubit.state as ResourceLoaded<Set<String>>).data, {'paid'});
      expect(notice.state!.failure, isNotNull);
      await cubit.close();
      await notice.close();
    });

    test('ArchiveListCubit search retargets; refresh repeats the same query', () async {
      final repo = _Archive();
      final notice = NoticeCubit();
      final cubit = ArchiveListCubit(repo, notice);
      await pumpEventQueue();
      await cubit.search(const ArchiveQuery(text: '  contract ', siteId: 's1'));
      await cubit.refresh();
      expect(repo.queries, [('', null), ('contract', 's1'), ('contract', 's1')]);
      await cubit.close();
      await notice.close();
    });

    test('HomeCubit failure is a ResourceFailed, not a throw', () async {
      final cubit = HomeCubit(_Home(), approver: true, dashboards: false);
      await pumpEventQueue();
      expect((cubit.state as ResourceFailed<HomeSummary>).failure, isA<ServerFailure>());
      await cubit.close();
    });

    test('UsersCubit side lists fall back to empty and are logged, users still load', () async {
      final cubit = UsersCubit(_Admin(), includeDisabled: false);
      await pumpEventQueue();
      expect((cubit.state as ResourceLoaded<List<JsonMap>>).data.length, 1);
      expect(await cubit.sites, isEmpty);
      expect(await cubit.depts, isEmpty);
      expect(lines.any((l) => l.contains('level=swallowed') && l.contains('source=users:sites')), isTrue);
      expect(lines.any((l) => l.contains('source=users:departments')), isTrue);
      await cubit.close();
    });

    test('AuthCubit restore failure signs out and is logged', () async {
      final cubit = AuthCubit(_Auth());
      await cubit.restore();
      expect(cubit.state, AuthStatus.signedOut);
      expect(lines.any((l) => l.contains('level=swallowed') && l.contains('source=auth:restore')), isTrue);
      await cubit.close();
    });
  });
}

class _Insight implements InsightRepository {
  final years = <int>[];
  @override
  Future<List<JsonMap>> budgets(int year) async {
    years.add(year);
    return [{'year': year}];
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
  Future<void> setEventMuted(String event, bool muted) async => throw ApiException(500);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Archive implements ArchiveRepository {
  final queries = <(String?, String?)>[];
  @override
  Future<JsonMap> search({String? query, String? siteId, String? type, String? dateFrom, String? dateTo, bool mine = false, bool? hasFiles, String? sort}) async {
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
  Future<HomeSummary> summary({required bool approver, required bool dashboards}) async =>
      throw ApiException(503);
}

class _Admin implements AdminRepository {
  @override
  Future<List<JsonMap>> users({bool includeDisabled = false}) async => [{'id': 'u1'}];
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
