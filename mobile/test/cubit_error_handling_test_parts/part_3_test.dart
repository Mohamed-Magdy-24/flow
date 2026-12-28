import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/contacts_cubit.dart';
import 'package:flow_mobile/features/settings/domain/entities/delegation.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/delegations_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/notification_prefs_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';

late List<String> lines;

void main() {
  setUp(() {
    lines = [];
    FlowErrorLog.sink = lines.add;
  });
  tearDown(() => FlowErrorLog.sink = debugPrint);

  group('feature cubits on ResourceCubit', () {
    test(
      'BudgetsCubit moveYear re-reads the new year and reload repeats it',
      () async {
        final repo = _Insight();
        final cubit = BudgetsCubit(repo, 2026);
        await pumpEventQueue();
        await cubit.moveYear(1);
        expect(repo.years, [2026, 2027]);
        await cubit.reload();
        expect(repo.years, [2026, 2027, 2027]);
        await cubit.close();
      },
    );

    test(
      'ContactsCubit waits for load, then rethrows with failed state',
      () async {
        final repo = _Messaging();
        final cubit = ContactsCubit(repo);
        await pumpEventQueue();
        expect(repo.calls, 0);
        await expectLater(cubit.load(), throwsA(isA<ApiException>()));
        expect(cubit.state, isA<ResourceFailed<List<ContactDto>>>());
        await cubit.close();
      },
    );

    test(
      'DelegationsCubit without manage rights loads empty without asking',
      () async {
        final repo = _Collaboration();
        final notice = NoticeCubit();
        final cubit = DelegationsCubit(repo, notice, canManage: false);
        await pumpEventQueue();
        expect((cubit.state as ResourceLoaded<List<Delegation>>).data, isEmpty);
        expect(repo.listCalls, 0);
        await cubit.delete('g1');
        expect(notice.state!.failure, isA<ServerFailure>());
        await cubit.close();
        await notice.close();
      },
    );

    test(
      'NotificationPrefsCubit rolls a failed toggle back and notices',
      () async {
        final notice = NoticeCubit();
        final cubit = NotificationPrefsCubit(_Profile(), notice);
        await pumpEventQueue();
        expect((cubit.state as ResourceLoaded<Set<String>>).data, {'paid'});
        await cubit.toggle('paid', false);
        expect((cubit.state as ResourceLoaded<Set<String>>).data, {'paid'});
        expect(notice.state!.failure, isNotNull);
        await cubit.close();
        await notice.close();
      },
    );
  });
}

class _Insight implements InsightRepository {
  @override
  Future<void> authorizeDashboardDownload() async {}
  final years = <int>[];
  @override
  Future<List<BudgetLineRow>> budgets(int year) async {
    years.add(year);
    return [
      BudgetLineRow.fromPayload(PayloadDto({'allocated': year})),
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
  Future<List<Delegation>> delegations() async {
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
