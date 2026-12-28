import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/productivity/data/repositories/productivity_repository_impl.dart';
import 'package:flow_mobile/features/productivity/demo_data_cubit.dart';

class _FakeApi extends ApiClient {
  int drafts = 2;
  bool tenantActive = true;
  bool failReads = false;
  bool failWrites = false;
  final calls = <String>[];

  @override
  Future<PayloadDto> getDto(String path) async {
    calls.add('GET $path');
    if (failReads) throw Exception('refused');
    return PayloadDto.fromDynamic({
      'demoDrafts': drafts,
      'demoTenant': {'active': tenantActive},
    });
  }

  @override
  Future<PayloadDto> postDto(
    String path,
    Object body, {
    String? idempotencyKey,
  }) async {
    calls.add('POST $path $body');
    if (failWrites) throw Exception('refused');
    drafts = 4;
    return PayloadDto.fromDynamic({
      'created': ['CDV', 'PR'],
      'skipped': [
        {'typeCode': 'INV'},
      ],
    });
  }
}

void main() {
  const en = Strings('en');

  test('load shows the demo count and location state', () async {
    final cubit = DemoDataCubit(ProductivityRepositoryImpl(_FakeApi()));
    await pumpEventQueue();
    expect(cubit.state.demoDrafts, 2);
    expect(cubit.state.tenantActive, isTrue);
    expect(cubit.state.busy, isFalse);
    await cubit.close();
  });

  test('a refused read leaves the count absent, as the screen says', () async {
    final cubit = DemoDataCubit(
      ProductivityRepositoryImpl(_FakeApi()..failReads = true),
    );
    await pumpEventQueue();
    expect(cubit.state.demoDrafts, isNull);
    await cubit.close();
  });

  test('create names the skipped types and reloads the count', () async {
    final api = _FakeApi();
    final cubit = DemoDataCubit(ProductivityRepositoryImpl(api));
    await pumpEventQueue();
    await cubit.act('create', en);
    expect(api.calls, [
      'GET /admin/demo-data',
      'POST /admin/demo-data {action: create}',
      'GET /admin/demo-data',
    ]);
    expect(cubit.state.demoDrafts, 4);
    expect(
      cubit.state.note,
      en('demoDataSkipped').replaceAll('{types}', 'INV'),
    );
    expect(cubit.state.busy, isFalse);
    await cubit.close();
  });

  test('a refused action keeps the count and says so', () async {
    final cubit = DemoDataCubit(
      ProductivityRepositoryImpl(_FakeApi()..failWrites = true),
    );
    await pumpEventQueue();
    await cubit.act('remove', en);
    expect(cubit.state.demoDrafts, 2);
    expect(cubit.state.note, en('demoDataRefused'));
    expect(cubit.state.busy, isFalse);
    await cubit.close();
  });
}
