import 'package:flow_mobile/core/domain/payload_dto.dart';

import 'dart:convert';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _MemoryStore implements TokenStore {
  final m = <String, String>{};
  @override
  Future<String?> read(String key) async => m[key];
  @override
  Future<void> write(String key, String value) async => m[key] = value;
  @override
  Future<void> delete(String key) async => m.remove(key);
}

http.Response _session(int n) => http.Response(
  jsonEncode({'accessToken': 'at$n', 'expiresIn': 900}),
  200,
  headers: {
    'set-cookie': 'flow_rt=rt$n; Path=/api/v1/auth; HttpOnly; SameSite=Strict',
  },
);

void main() {
  test('remember me on saves the refresh token in the keystore; off holds it for the run only', () async {
    final store = _MemoryStore();
    String? refreshCookieSent;
    final mock = MockClient((req) async {
      if (req.url.path.endsWith('/auth/login')) {
        final body = PayloadDto.fromDynamic(jsonDecode(req.body));
        return _session(
          body.hasValue('rememberMe') && !body.boolean('rememberMe') ? 2 : 1,
        );
      }
      if (req.url.path.endsWith('/auth/refresh')) {
        refreshCookieSent = req.headers['cookie'];
        return _session(3);
      }
      return http.Response('{}', 404);
    });
    final api = ApiClient(client: mock, storage: store);

    // On: the refresh token is remembered across app runs.
    await api.login('https://flow.test', 'sara@flow.test', 'Password1!');
    expect(store.m['flow_rt'], 'rt1');

    await api.logout();
    expect(store.m.containsKey('flow_rt'), isFalse);

    // Off: nothing touches the keystore, but the session still refreshes and the rotated
    // token stays in memory too.
    await api.login(
      'https://flow.test',
      'sara@flow.test',
      'Password1!',
      rememberMe: false,
    );
    expect(store.m.containsKey('flow_rt'), isFalse);
    expect(await api.restore(), isTrue);
    expect(refreshCookieSent, 'flow_rt=rt2');
    expect(store.m.containsKey('flow_rt'), isFalse);
  });
}
