import 'dart:async';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/data/dtos/access_request_dto.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request_grant.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/access_requests_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/ask_access_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/request_access_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';

AccessRequest _request() => accessRequestFromPayload(
  PayloadDto({
    'id': 'r1',
    'roleCodes': ['dept_manager'],
    'typeCodes': ['PCV'],
    'siteIds': ['s2'],
    'capabilityKeys': ['archive.upload'],
    'requester': {
      'roleCodes': ['standard_user'],
      'typeCodes': ['CDV'],
      'siteIds': ['s1'],
    },
  }),
);

class _FakeRepo implements AccessRequestRepository {
  int submits = 0, decides = 0, cancels = 0;
  Completer<void>? gate;
  Object? failure;

  Future<void> _run() async {
    if (gate != null) await gate!.future;
    if (failure != null) throw failure!;
  }

  @override
  Future<AccessOptions> options() async =>
      const AccessOptions(roles: [], types: [], sites: [], capabilities: []);
  @override
  Future<List<AccessRequest>> mine() async => [];
  @override
  Future<List<AccessRequest>> forApproval() async => [_request()];
  @override
  Future<void> submit({
    required String reason,
    required List<String> roles,
    required List<String> types,
    required List<String> sites,
    required List<String> capabilities,
  }) async {
    submits++;
    await _run();
  }

  @override
  Future<void> cancel(String id) async {
    cancels++;
    await _run();
  }

  @override
  Future<void> decide(String id, String action, AccessDecision body) async {
    decides++;
    await _run();
  }
}

class _FakeProfile implements ProfileRepository {
  _FakeProfile({this.failure});
  final Object? failure;

  @override
  Future<MeAccount> me() async {
    if (failure != null) throw failure!;
    return MeAccount.fromPayload(PayloadDto({
      'effective': {'manageUserRoles': true},
    }));
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('ask send drops a second send while the first is in flight', () async {
    final repo = _FakeRepo()..gate = Completer<void>();
    final notice = NoticeCubit();
    final cubit = AskAccessCubit(repo, notice);
    Future<bool> send() => cubit.send(
      reason: 'need it',
      roles: {'dept_manager'},
      types: {},
      sites: {},
      capabilities: {},
    );
    final first = send();
    final second = await send();
    expect(second, isFalse);
    repo.gate!.complete();
    expect(await first, isTrue);
    expect(repo.submits, 1);
    expect(cubit.state, isFalse);
    await cubit.close();
    await notice.close();
  });

  test('ask send failure is visible and clears the busy state', () async {
    final repo = _FakeRepo()..failure = Exception('refused');
    final notice = NoticeCubit();
    final cubit = AskAccessCubit(repo, notice);
    final ok = await cubit.send(
      reason: 'need it',
      roles: {'dept_manager'},
      types: {},
      sites: {},
      capabilities: {},
    );
    expect(ok, isFalse);
    expect(cubit.state, isFalse);
    expect(notice.state, isNotNull);
    await cubit.close();
    await notice.close();
  });

  test('decide drops a second answer for the same request', () async {
    final repo = _FakeRepo()..gate = Completer<void>();
    final notice = NoticeCubit();
    final cubit = AccessRequestsCubit(repo, _FakeProfile(), notice);
    await cubit.stream.firstWhere((s) => s is ResourceLoaded<ApprovalInbox>);
    final first = cubit.decide(
      'r1',
      'approve',
      const AccessDecision(),
      'settings.saved',
    );
    final second = await cubit.decide(
      'r1',
      'reject',
      const AccessDecision(),
      'settings.saved',
    );
    expect(second, isFalse);
    repo.gate!.complete();
    expect(await first, isTrue);
    expect(repo.decides, 1);
    await cubit.close();
    await notice.close();
  });

  test(
    'profile failure fails the inbox load instead of demoting silently',
    () async {
      final repo = _FakeRepo();
      final notice = NoticeCubit();
      final cubit = AccessRequestsCubit(
        repo,
        _FakeProfile(failure: Exception('profile down')),
        notice,
      );
      final state = await cubit.stream.firstWhere(
        (s) => s is ResourceFailed<ApprovalInbox>,
      );
      expect(state, isA<ResourceFailed<ApprovalInbox>>());
      await cubit.close();
      await notice.close();
    },
  );

  test('cancel drops a second cancel while the first is in flight', () async {
    final repo = _FakeRepo()..gate = Completer<void>();
    final notice = NoticeCubit();
    final cubit = RequestAccessCubit(repo, notice);
    await cubit.stream.firstWhere((s) => s is ResourceLoaded<MyRequests>);
    final first = cubit.cancel('r1');
    final second = await cubit.cancel('r1');
    expect(second, isFalse);
    repo.gate!.complete();
    expect(await first, isTrue);
    expect(repo.cancels, 1);
    await cubit.close();
    await notice.close();
  });
}
