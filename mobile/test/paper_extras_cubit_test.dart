import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_extras_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_extras_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_extras_dto.dart';

class _Extras implements PaperExtrasRepository {
  bool following = false;
  bool failWrites = false;
  bool failReads = false;
  final calls = <String>[];

  @override
  Future<PaperExtrasDto> extras(String documentId) async {
    calls.add('GET /documents/$documentId/extras');
    if (failReads) throw Exception('unreachable');
    return PaperExtrasDto(
      following: following,
      followerCount: following ? 1 : 0,
      amountWordsAr: null,
      amountWordsEn: null,
      qrModules: const [],
      number: null,
    );
  }

  @override
  Future<List<RecurringPaperDto>> recurringRules() async {
    calls.add('GET /recurring-papers');
    if (failReads) throw Exception('unreachable');
    return const [];
  }

  @override
  Future<void> setFollowing(
    String documentId, {
    required bool following,
  }) async {
    calls.add(
      following
          ? 'POST /documents/$documentId/follow {}'
          : 'DELETE /documents/$documentId/follow',
    );
    if (failWrites) throw Exception('refused');
    this.following = following;
  }

  @override
  Future<void> createRecurring(
    String documentId, {
    required String cadence,
  }) async {
    calls.add('POST /documents/$documentId/recurring {cadence: $cadence}');
    if (failWrites) throw Exception('refused');
  }

  @override
  Future<void> setRuleActive(String ruleId, {required bool active}) async {
    if (failWrites) throw Exception('refused');
  }

  @override
  Future<void> deleteRule(String ruleId) async {
    if (failWrites) throw Exception('refused');
  }
}

void main() {
  test('paper extras load, follow and recurring ride the cubit', () async {
    final api = _Extras();
    final notice = NoticeCubit();
    final cubit = PaperExtrasCubit(api, notice, documentId: 'doc1');
    await pumpEventQueue();
    expect(cubit.state.extras?.following, isFalse);
    expect(cubit.state.cadence, 'monthly');

    await cubit.toggleFollow();
    expect(cubit.state.extras?.following, isTrue);
    expect(cubit.state.busy, isFalse);

    cubit.setCadence('weekly');
    await cubit.createRecurring();
    expect(
      api.calls,
      contains('POST /documents/doc1/recurring {cadence: weekly}'),
    );

    api.failWrites = true;
    await cubit.toggleFollow();
    expect(notice.state?.messageKey, 'extrasFailed');
    expect(cubit.state.busy, isFalse);
    await cubit.close();
    await notice.close();
  });

  test('a failed extras read leaves the panel absent', () async {
    final api = _Extras()..failReads = true;
    final cubit = PaperExtrasCubit(api, NoticeCubit(), documentId: 'doc1');
    await pumpEventQueue();
    expect(cubit.state.extras, isNull);
    expect(cubit.state.rules, isEmpty);
    await cubit.close();
  });
}
