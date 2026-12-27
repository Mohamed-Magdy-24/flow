import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/push/push_service.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _TokenStore implements TokenStore {
  final m = <String, String>{};
  @override
  Future<String?> read(String k) async => m[k];
  @override
  Future<void> write(String k, String v) async => m[k] = v;
  @override
  Future<void> delete(String k) async => m.remove(k);
}

class _Bridge implements PushNativeBridge {
  String? currentToken = 'fcm-token-1';

  @override
  Future<PushNativeStatus> status() async =>
      const PushNativeStatus(configured: true, permissionGranted: true);

  @override
  Future<bool> requestPermission() async => true;

  @override
  Future<String?> token() async => currentToken;

  @override
  Future<Object?> takeInitialPayload() async => null;

  @override
  void onToken(void Function(String token) handler) {}

  @override
  void onTap(void Function(Object? payload) handler) {}
}

class _Store implements PushLocalStore {
  bool opted = false;
  String? savedToken;

  @override
  Future<bool> optedIn() async => opted;

  @override
  Future<void> setOptedIn(bool value) async => opted = value;

  @override
  Future<String?> token() async => savedToken;

  @override
  Future<void> setToken(String? value) async => savedToken = value;
}

/// A server whose DELETE /push/subscriptions answer each test controls.
class _Server {
  int deleteStatus = 204;
  bool deleteThrows = false;
  final calls = <String>[];
}

({PushService push, _Server server, _Store store}) _harness() {
  final server = _Server();
  final mock = MockClient((req) async {
    final path = req.url.path.replaceFirst('/api/v1', '');
    server.calls.add('${req.method} $path');
    if (path == '/push/config') {
      return http.Response('{"enabled":true}', 200);
    }
    if (req.method == 'DELETE') {
      if (server.deleteThrows) {
        throw http.ClientException('offline', req.url);
      }
      return http.Response('', server.deleteStatus);
    }
    return http.Response('', 204);
  });
  final api = ApiClient(client: mock, storage: _TokenStore())
    ..baseUrl = 'https://flow.test';
  final store = _Store();
  return (
    push: PushService(api, bridge: _Bridge(), store: store),
    server: server,
    store: store,
  );
}

/// Enables push so the device is registered and opted in, as disable and
/// logout find it.
Future<({PushService push, _Server server, _Store store})> _enabled() async {
  final h = _harness();
  await h.push.enable('en');
  expect(h.push.state.value.phase, PushPhase.enabled);
  expect(h.store.opted, isTrue);
  expect(h.store.savedToken, 'fcm-token-1');
  h.server.calls.clear();
  return h;
}

void main() {
  group('PushService unregister', () {
    test('a 500 on disable retains the token and stays opted in, '
        'then a retry can opt out', () async {
      final h = await _enabled();
      // The stored copy is gone, so retaining must re-persist the token
      // the bridge reports, not merely skip clearing it.
      h.store.savedToken = null;
      h.server.deleteStatus = 500;

      await h.push.disable();

      expect(h.server.calls, ['DELETE /push/subscriptions']);
      expect(h.store.savedToken, 'fcm-token-1');
      expect(h.store.opted, isTrue);
      expect(h.push.state.value.optedIn, isTrue);
      expect(h.push.state.value.phase, PushPhase.enabled);
      expect(h.push.state.value.busy, isFalse);

      h.server.deleteStatus = 204;
      await h.push.disable();

      expect(h.store.savedToken, isNull);
      expect(h.store.opted, isFalse);
      expect(h.push.state.value.phase, PushPhase.disabled);
      expect(h.push.state.value.optedIn, isFalse);
    });

    test('a 404 on disable clears the token and opts out', () async {
      final h = await _enabled();
      h.server.deleteStatus = 404;

      await h.push.disable();

      expect(h.store.savedToken, isNull);
      expect(h.store.opted, isFalse);
      expect(h.push.state.value.phase, PushPhase.disabled);
      expect(h.push.state.value.optedIn, isFalse);
    });

    test('a 204 on disable clears the token and opts out', () async {
      final h = await _enabled();
      h.server.deleteStatus = 204;

      await h.push.disable();

      expect(h.store.savedToken, isNull);
      expect(h.store.opted, isFalse);
      expect(h.push.state.value.phase, PushPhase.disabled);
      expect(h.push.state.value.optedIn, isFalse);
    });

    test('a transport failure on disable retains the token and '
        'stays opted in', () async {
      final h = await _enabled();
      h.server.deleteThrows = true;

      await h.push.disable();

      expect(h.store.savedToken, 'fcm-token-1');
      expect(h.store.opted, isTrue);
      expect(h.push.state.value.optedIn, isTrue);
      expect(h.push.state.value.phase, PushPhase.enabled);
      expect(h.push.state.value.busy, isFalse);
    });

    test('logout proceeds when unregistering fails and keeps the '
        'token for a later retry', () async {
      final h = await _enabled();
      h.server.deleteStatus = 500;

      await h.push.unregisterForLogout();

      expect(h.server.calls, ['DELETE /push/subscriptions']);
      expect(h.store.savedToken, 'fcm-token-1');
      // The device choice survives sign-out for the next sign-in.
      expect(h.store.opted, isTrue);
    });
  });
}
