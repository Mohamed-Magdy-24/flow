import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';

/// Captured structured log lines for one test.
late List<String> lines;

void main() {
  setUp(() {
    lines = [];
    FlowErrorLog.sink = lines.add;
  });
  tearDown(() => FlowErrorLog.sink = debugPrint);

  group('error reporting', () {
    test('describe never logs a server body', () {
      final text = FlowErrorLog.describe(
        ApiException(403, PayloadDto({
          'error': {'code': 'forbidden', 'detail': 'secret-value'},
        })),
      );
      expect(text, contains('status=403'));
      expect(text, contains('code=forbidden'));
      expect(text, isNot(contains('secret-value')));
    });

    test('BlocObserver logs an error escaping a cubit', () async {
      final previous = Bloc.observer;
      Bloc.observer = const FlowBlocObserver();
      addTearDown(() => Bloc.observer = previous);
      final cubit = ResourceCubit<int>(() async => 1);
      const FlowBlocObserver().onError(
        cubit,
        StateError('boom'),
        StackTrace.current,
      );
      expect(
        lines.any(
          (l) =>
              l.contains('level=error') &&
              l.contains('bloc:ResourceCubit<int>') &&
              l.contains('boom'),
        ),
        isTrue,
      );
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
      FlutterError.onError!(
        FlutterErrorDetails(exception: StateError('frame')),
      );
      expect(
        lines.any((l) => l.contains('source=flutter') && l.contains('frame')),
        isTrue,
      );
      expect(
        PlatformDispatcher.instance.onError!(
          StateError('plat'),
          StackTrace.current,
        ),
        isTrue,
      );
      expect(
        lines.any((l) => l.contains('source=platform') && l.contains('plat')),
        isTrue,
      );
    });
  });
}

class _Insight implements InsightRepository {
  final years = <int>[];
  @override
  Future<List<PayloadDto>> budgets(int year) async {
    years.add(year);
    return [
      PayloadDto({'year': year}),
    ];
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Messaging implements MessagingRepository {
  var calls = 0;
  @override
  Future<List<ContactDto>> contacts() async {
    calls++;
    throw ApiException(500);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Collaboration implements CollaborationRepository {
  var listCalls = 0;
  @override
  Future<List<PayloadDto>> delegations() async {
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
  Future<PayloadDto> search({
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
    return PayloadDto({'items': []});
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
  Future<List<PayloadDto>> users({bool includeDisabled = false}) async => [
    PayloadDto({'id': 'u1'}),
  ];
  @override
  Future<List<PayloadDto>> sites() async => throw ApiException(500);
  @override
  Future<PayloadDto> accessOptions() async => throw ApiException(500);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Auth implements AuthRepository {
  @override
  Future<bool> restore() async => throw ApiException(401);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
