import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_extras_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_extras_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_extras_dto.dart';

class _Api extends ApiClient {
  bool following = false;
  bool failWrites = false;
  bool failReads = false;
  final calls = <String>[];

  @override
  Future<PayloadDto> getDto(String path) async {
    calls.add('GET $path');
    if (failReads) throw Exception('unreachable');
    if (path.endsWith('/extras')) {
      return PayloadDto({
        'following': following,
        'followerCount': following ? 1 : 0,
      });
    }
    return PayloadDto({'items': const <Object>[]});
  }

  @override
  Future<void> post(String path, Object body, {String? idempotencyKey}) async {
    calls.add('POST $path $body');
    if (failWrites) throw Exception('refused');
    if (path.endsWith('/follow')) following = true;
  }

  @override
  Future<void> delete(String path, {Object? body}) async {
    calls.add('DELETE $path');
    if (failWrites) throw Exception('refused');
    if (path.endsWith('/follow')) following = false;
  }
}

/// The cubits take their repository, not the client, so this fake sits between them and the
/// recording client: every call still lands in [calls] exactly as the assertions read it.
class _Extras implements PaperExtrasRepository {
  _Extras(this.api);
  final _Api api;

  @override
  Future<PaperExtrasDto> extras(String documentId) async =>
      PaperExtrasDto.fromPayload(await api.getDto('/documents/$documentId/extras'));

  @override
  Future<List<RecurringPaperDto>> recurringRules() async => const [];

  @override
  Future<void> setFollowing(String documentId, {required bool following}) async {
    if (following) {
      await api.post('/documents/$documentId/follow', const <String, Object?>{});
    } else {
      await api.delete('/documents/$documentId/follow');
    }
  }

  @override
  Future<void> createRecurring(String documentId, {required String cadence}) =>
      api.post('/documents/$documentId/recurring', {'cadence': cadence});

  @override
  Future<void> setRuleActive(String ruleId, {required bool active}) =>
      api.post('/recurring/$ruleId', {'active': active});

  @override
  Future<void> deleteRule(String ruleId) => api.delete('/recurring/$ruleId');
}


void main() {
  test('paper extras load, follow and recurring ride the cubit', () async {
    final api = _Api();
    final notice = NoticeCubit();
    final cubit = PaperExtrasCubit(_Extras(api), notice, documentId: 'doc1');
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
    final api = _Api()..failReads = true;
    final cubit = PaperExtrasCubit(_Extras(api), NoticeCubit(), documentId: 'doc1');
    await pumpEventQueue();
    expect(cubit.state.extras, isNull);
    expect(cubit.state.rules, isEmpty);
    await cubit.close();
  });
}
