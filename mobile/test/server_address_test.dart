import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/config/app_config.dart';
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

void main() {
  group('server address rule', () {
    test('https is always accepted', () {
      expect(
        AppConfig.isAllowedServer('https://flow.example.com', emulator: false),
        isTrue,
      );
      expect(
        AppConfig.isAllowedServer(
          '  https://flow.example.com/  ',
          emulator: false,
        ),
        isTrue,
      );
    });

    test('plain http is refused outside the emulator build', () {
      expect(
        AppConfig.isAllowedServer('http://flow.example.com', emulator: false),
        isFalse,
      );
      expect(
        AppConfig.isAllowedServer('http://10.0.2.2:3000', emulator: false),
        isFalse,
      );
      expect(
        AppConfig.isAllowedServer('http://localhost:3000', emulator: false),
        isFalse,
      );
    });

    test('plain http is allowed only to the emulator loopback hosts in the emulator build', () {
      expect(
        AppConfig.isAllowedServer('http://10.0.2.2:3000', emulator: true),
        isTrue,
      );
      expect(
        AppConfig.isAllowedServer('http://localhost:3000', emulator: true),
        isTrue,
      );
      expect(
        AppConfig.isAllowedServer('http://flow.example.com', emulator: true),
        isFalse,
      );
    });

    test('other schemes, empty and malformed addresses are refused', () {
      for (final bad in [
        '',
        '   ',
        'ftp://flow.example.com',
        'flow.example.com',
        'https://',
        'not a url',
      ]) {
        expect(
          AppConfig.isAllowedServer(bad, emulator: true),
          isFalse,
          reason: bad,
        );
      }
    });
  });

  test('a refused address is not remembered and no request is sent', () async {
    final store = _MemoryStore();
    var calls = 0;
    final client = MockClient((req) async {
      calls++;
      return http.Response('{}', 200);
    });
    final api = ApiClient(client: client, storage: store);
    await expectLater(
      api.login('http://flow.example.com', 'a@b.c', 'pw'),
      throwsA(isA<ApiException>()),
    );
    expect(store.m, isEmpty);
    expect(calls, 0);
  });

  test('an address saved before the rule is ignored on restore', () async {
    final store = _MemoryStore()..m['server'] = 'http://flow.example.com';
    final api = ApiClient(
      client: MockClient((req) async => http.Response('{}', 401)),
      storage: store,
    );
    await api.loadServer();
    expect(api.baseUrl, isEmpty);
  });
}
