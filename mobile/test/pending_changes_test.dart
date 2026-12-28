import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/pending_changes/data/dtos/pending_change_dto.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/pending_changes/domain/repositories/pending_change_repository.dart';
import 'package:flow_mobile/features/pending_changes/presentation/cubit/pending_changes_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';

class _Repo implements PendingChangeRepository {
  final List<String> decided = [];
  bool mineAsked = false;

  @override
  Future<PendingChangeQueue> queue({bool mine = false}) async {
    mineAsked = mine;
    return PendingChangeQueue(
      pending: 1,
      items: [
        PendingChangeDto.fromPayload(
          PayloadDto({
            'id': 'pc1',
            'kind': 'account-access',
            'status': 'pending',
            'makerId': mine ? 'me' : 'maker1',
            'makerName': 'Maker',
            'classification': 'expansion',
            'reasons': ['gains'],
            'diff': [
              {
                'path': 'roleCodes',
                'before': ['standard_user'],
                'after': ['standard_user', 'cfo'],
                'direction': 'expansion',
                'reason': 'gains a role',
              },
            ],
          }),
        ),
      ],
    );
  }

  @override
  Future<PendingChange> decide(
    String id,
    PendingDecision decision, {
    String note = '',
  }) async {
    decided.add('$id/${decision.name}/$note');
    return (await queue()).items.first;
  }
}

class _Profile implements ProfileRepository {
  @override
  Future<MeAccount> me() async => MeAccount.fromPayload(PayloadDto({'id': 'me'}));

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Future<void> settle(PendingChangesCubit cubit) async {
  for (var i = 0; i < 200 && cubit.state is ResourceLoading; i++) {
    await Future<void>.delayed(const Duration(milliseconds: 1));
  }
}

void main() {
  test('DTO parses the queue row and the diff', () {
    final change = PendingChangeDto.fromPayload(
      PayloadDto({
        'id': 'pc1',
        'kind': 'capability',
        'status': 'pending',
        'makerId': 'u1',
        'selfBenefit': true,
        'diff': <Map<String, Object?>>[
          {
            'path': 'overrides',
            'before': null,
            'after': 'allow',
            'direction': 'expansion',
          },
        ],
      }),
    );
    expect(change.kind, PendingChangeKind.capability);
    expect(change.waiting, isTrue);
    expect(change.selfBenefit, isTrue);
    expect(change.diff.single.before, '—');
    expect(change.diff.single.after, 'allow');
  });

  test('outcome reads the 202 body and is null when applied at once', () {
    final outcome = PendingChangeDto.outcome(
      PayloadDto({
        'status': 'pending',
        'privilegeChangeRequestId': 'pc9',
        'diff': <Map<String, Object?>>[
          {
            'path': 'siteIds',
            'before': [],
            'after': ['s2'],
            'direction': 'expansion',
          },
        ],
      }),
    );
    expect(outcome?.requestId, 'pc9');
    expect(outcome?.diff.single.after, 's2');
    expect(PendingChangeDto.outcome(const PayloadDto.empty()), isNull);
    expect(PendingChangeDto.outcome(PayloadDto({'status': 'pending'})), isNull);
  });

  test('cubit loads, marks mine, decides once with the reason', () async {
    final repo = _Repo();
    final notice = NoticeCubit();
    final cubit = PendingChangesCubit(repo, _Profile(), notice);
    await settle(cubit);
    var data = (cubit.state as ResourceLoaded<PendingChangesData>).data;
    expect(data.queue.pending, 1);
    expect(data.isMine(data.queue.items.single), isFalse);

    final ok = await cubit.decide(
      data.queue.items.single,
      PendingDecision.approve,
      note: 'checked',
    );
    expect(ok, isTrue);
    expect(repo.decided, ['pc1/approve/checked']);
    expect(notice.state?.messageKey, 'pendingChanges.approved');

    await cubit.showMine(true);
    data = (cubit.state as ResourceLoaded<PendingChangesData>).data;
    expect(repo.mineAsked, isTrue);
    expect(data.isMine(data.queue.items.single), isTrue);
    await cubit.close();
    await notice.close();
  });
}
