import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/destination_row_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/outbound_destination_dto.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/bulk_approve_cubit.dart';

class _Api extends ApiClient {
  bool failWrites = false;
  final calls = <String>[];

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
