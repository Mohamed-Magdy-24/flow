import 'package:flow_mobile/core/domain/payload_dto.dart';

import 'dart:convert';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/push/push_route.dart';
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
  _Bridge({this.configured = true, this.permission = true});

  bool configured;
  bool permission;
  String? currentToken = 'fcm-token-1';
  void Function(String token)? tokenHandler;
  void Function(Object? payload)? tapHandler;

  @override
  Future<PushNativeStatus> status() async =>
      PushNativeStatus(configured: configured, permissionGranted: permission);

  @override
  Future<bool> requestPermission() async => permission;

  @override
  Future<String?> token() async => configured ? currentToken : null;

  @override
  Future<Object?> takeInitialPayload() async => null;

  @override
  void onToken(void Function(String token) handler) => tokenHandler = handler;

  @override
  void onTap(void Function(Object? payload) handler) => tapHandler = handler;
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

/// A server that records the push calls and answers config as told.
({PushService push, List<String> calls, _Bridge bridge, _Store store})
_harness({
  bool configured = true,
  bool permission = true,
  PayloadDto config = const PayloadDto({'enabled': true}),
}) {
  final calls = <String>[];
  final mock = MockClient((req) async {
    final path = req.url.path.replaceFirst('/api/v1', '');
    calls.add('${req.method} $path ${req.body}');
    if (path == '/push/config') return http.Response(jsonEncode(config), 200);
    return http.Response('', 204);
  });
  final api = ApiClient(client: mock, storage: _TokenStore())
    ..baseUrl = 'https://flow.test';
  final bridge = _Bridge(configured: configured, permission: permission);
  final store = _Store();
  return (
    push: PushService(api, bridge: bridge, store: store),
    calls: calls,
    bridge: bridge,
    store: store,
  );
}

void main() {
  group('parsePushTarget', () {
    test('a document id opens that document, in every spelling', () {
      expect(parsePushTarget({'documentId': 'doc-1'}).documentId, 'doc-1');
      expect(parsePushTarget({'document_id': 'doc_2'}).documentId, 'doc_2');
      expect(parsePushTarget({'docId': 'd3'}).documentId, 'd3');
      expect(
        parsePushTarget({
          'data': {'documentId': 'd4'},
        }).documentId,
        'd4',
      );
    });

    test('routes to a document or the notifications list', () {
      expect(
        parsePushTarget({'route': '/documents/doc-9'}).documentId,
        'doc-9',
      );
      expect(
        parsePushTarget({'url': 'flow://documents/doc-9'}).documentId,
        'doc-9',
      );
      expect(
        parsePushTarget({'route': '/notifications'}).isNotifications,
        isTrue,
      );
      expect(
        parsePushTarget({'route': 'notifications'}).isNotifications,
        isTrue,
      );
    });

    test('the notification button action rides with the paper (#36)', () {
      expect(
        parsePushTarget({
          'documentId': 'doc-1',
          'notificationAction': 'approve',
        }).action,
        'approve',
      );
      expect(
        parsePushTarget({
          'route': '/documents/doc-9',
          'notificationAction': 'return',
        }).action,
        'return',
      );
      expect(
        parsePushTarget({
          'documentId': 'doc-1',
          'notificationAction': 'delete_everything',
        }).action,
        isNull,
      );
      expect(parsePushTarget({'documentId': 'doc-1'}).action, isNull);
    });

    test('anything untrusted falls back to the notifications list', () {
      expect(parsePushTarget(null).isNotifications, isTrue);
      expect(
        parsePushTarget({'route': 'https://evil.example/documents/d1'})
            .isNotifications,
        isTrue,
      );
      expect(
        parsePushTarget({'route': '/documents/../admin'}).isNotifications,
        isTrue,
      );
      expect(
        parsePushTarget({'documentId': '../etc/passwd'}).isNotifications,
        isTrue,
      );
      expect(parsePushTarget({'documentId': ''}).isNotifications, isTrue);
      expect(
        parsePushTarget({'route': '/settings/users'}).isNotifications,
        isTrue,
      );
      expect(
        parsePushTarget({'title': 'Approved', 'body': 'Your paper'})
            .isNotifications,
        isTrue,
      );
    });
  });
}
