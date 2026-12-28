import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';

import 'roles_eta_test_support.dart';

class CatalogFakeApi extends ApiClient {
  final calls = <String>[];
  Object? body;

  @override
  Future<PayloadDto> getDto(String path) async {
    calls.add('GET $path');
    return PayloadDto(
      path == '/roles'
          ? {
              'items': [roleRow],
            }
          : etaProfileRow,
    );
  }

  @override
  Future<List<PayloadDto>> getListDto(String path) async {
    calls.add('GET $path');
    return const [
      PayloadDto({
        'code': 'T1',
        'subtype': 'V009',
        'nameEn': 'VAT',
        'nameAr': 'قيمة مضافة',
        'rate': '14.00000',
        'active': true,
      }),
    ];
  }

  @override
  Future<PayloadDto> postDto(
    String path,
    Object body, {
    String? idempotencyKey,
  }) async {
    calls.add('POST $path');
    this.body = body;
    return const PayloadDto({
      'status': 'pending',
      'privilegeChangeRequestId': 'req-7',
    });
  }

  @override
  Future<PayloadDto> putDto(String path, Object body) async {
    calls.add('PUT $path');
    this.body = body;
    return const PayloadDto(roleRow);
  }

  @override
  Future<void> put(String path, Object body) async {
    calls.add('PUT $path');
    this.body = body;
  }

  @override
  Future<void> delete(String path, {Object? body}) async {
    calls.add('DELETE $path');
  }
}
