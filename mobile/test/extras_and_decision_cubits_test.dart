import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_extras_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_extras_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_extras_dto.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/destination_row_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/outbound_destination_dto.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/bulk_approve_cubit.dart';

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

  @override
  Future<PayloadDto> postDto(
    String path,
    Object body, {
    String? idempotencyKey,
  }) async {
    calls.add('POST $path $body');
    if (failWrites) throw Exception('refused');
    return PayloadDto({
      'results': [
        {'ok': true},
        {'ok': false},
      ],
    });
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

class _Shell implements ShellRepository {
  _Shell(this.api);
  final _Api api;

  @override
  Future<BulkApproveResultDto> bulkApprove(List<BulkApproveSelectionDto> selected) async =>
      BulkApproveResultDto.fromPayload(await api.postDto('/documents/bulk-approve', {
        'items': [for (final item in selected) {'id': item.id, 'version': item.version}],
      }));

  // Only the one call this test drives; anything else is a bug in the test, not a silent pass.
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Admin implements AdminRepository {
  bool? approvedAllowPrivate;
  String? revokedId;

  @override
  Future<OutboundDestinationDto> approveOutboundDestination(
    String id, {
    required bool allowPrivate,
  }) async {
    approvedAllowPrivate = allowPrivate;
    return _destination(DestinationStatus.approved);
  }

  @override
  Future<OutboundDestinationDto> revokeOutboundDestination(String id) async {
    revokedId = id;
    return _destination(DestinationStatus.revoked);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

OutboundDestinationDto _destination(DestinationStatus status) =>
    OutboundDestinationDto(
      id: 'd1',
      label: 'http://nav:7048/DynamicsNAV/OData',
      allowPrivate: true,
      purpose: DestinationPurpose.odataSource,
      note: null,
      requestedByName: 'Magdy',
      status: status,
    );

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

  test('bulk approve reports how many went through', () async {
    final api = _Api();
    final notice = NoticeCubit();
    final cubit = BulkApproveCubit(_Shell(api), notice);
    await cubit.approve([
      const BulkApproveSelectionDto(id: 'a', version: 1),
      const BulkApproveSelectionDto(id: 'b', version: 2),
    ]);
    expect(notice.state?.messageKey, 'extrasBulkDone');
    expect(notice.state?.args, {'count': '1', 'total': '2'});
    expect(cubit.state.busy, isFalse);

    api.failWrites = true;
    await cubit.approve([
      const BulkApproveSelectionDto(id: 'a', version: 1),
    ]);
    expect(notice.state?.messageKey, 'extrasFailed');
    await cubit.close();
    await notice.close();
  });

  test('destination row needs the private acknowledgement', () async {
    final repo = _Admin();
    final notice = NoticeCubit();
    var decided = 0;
    final cubit = DestinationRowCubit(
      repo,
      notice,
      destination: _destination(DestinationStatus.pending),
      onDecided: () async => decided++,
    );
    expect(cubit.state.allowPrivate, isTrue);
    expect(cubit.state.approveBlocked, isTrue);

    cubit.setAcknowledged(true);
    expect(cubit.state.approveBlocked, isFalse);
    // Changing the private choice withdraws the acknowledgement.
    cubit.setAllowPrivate(false);
    expect(cubit.state.acknowledged, isFalse);
    cubit.setAllowPrivate(true);
    expect(cubit.state.approveBlocked, isTrue);

    cubit.setAcknowledged(true);
    await cubit.approve();
    expect(repo.approvedAllowPrivate, isTrue);
    expect(notice.state?.messageKey, 'destinations.decided');
    expect(decided, 1);
    expect(cubit.state.busy, isFalse);
    await cubit.close();
    await notice.close();
  });
}
