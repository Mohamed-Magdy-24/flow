import 'dart:convert';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _Store implements TokenStore {
  final m = <String, String>{};
  @override
  Future<String?> read(String k) async => m[k];
  @override
  Future<void> write(String k, String v) async => m[k] = v;
  @override
  Future<void> delete(String k) async => m.remove(k);
}

void main() {
  test('factory switch sends x-active-site only on document lists, inbox and dashboards', () async {
    final seen = <String, String?>{};
    final mock = MockClient((req) async {
      seen[req.url.path.replaceFirst('/api/v1', '')] =
          req.headers['x-active-site'];
      return http.Response(jsonEncode({'items': <Object?>[], 'total': 0}), 200);
    });
    final api = ApiClient(client: mock, storage: _Store());
    api.baseUrl = 'https://flow.test';
    await api.getDto('/documents?scope=mine');
    expect(seen['/documents'], isNull);
    api.activeSite = 'site-1';
    await api.getDto('/documents?scope=mine');
    await api.getDto('/inbox');
    await api.getDto('/dashboards/summary?months=12');
    await api.getDto('/notifications');
    expect(seen['/documents'], 'site-1');
    expect(seen['/inbox'], 'site-1');
    expect(seen['/dashboards/summary'], 'site-1');
    expect(seen['/notifications'], isNull);
    api.activeSite = null;
    await api.getDto('/inbox');
    expect(seen['/inbox'], isNull);
  });
}
