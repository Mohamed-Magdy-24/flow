import 'dart:convert';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen.dart';

import 'support/harness.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

class _MemoryStore implements TokenStore {
  final m = <String, String>{};
  @override
  Future<String?> read(String key) async => m[key];
  @override
  Future<void> write(String key, String value) async => m[key] = value;
  @override
  Future<void> delete(String key) async => m.remove(key);
}

http.Response _json(Object body, int status) =>
    http.Response(jsonEncode(body), status);

/// A signed-in client whose documents call is refused with 401, so the saved session is tried.
ApiClient _expiredClient(_MemoryStore store, http.Response Function() refresh) {
  final mock = MockClient((req) async {
    if (req.url.path.endsWith('/auth/refresh')) return refresh();
    return _json({
      'error': {'code': 'unauthorized'},
    }, 401);
  });
  return ApiClient(client: mock, storage: store)..baseUrl = 'https://flow.test';
}

Future<void> _signInWith(
  WidgetTester tester,
  Strings s,
  Future<http.Response> Function(http.Request) respond,
) async {
  final mock = MockClient(respond);
  await tester.pumpWidget(
    flowTestApp(
      ApiClient(client: mock, storage: _MemoryStore()),
      s,
      const LoginScreen(),
    ),
  );
  await tester.pumpAndSettle();
  final fields = find.byType(TextField);
  await tester.enterText(fields.at(0), 'https://flow.test');
  await tester.enterText(fields.at(1), 'sara@flow.test');
  await tester.enterText(fields.at(2), 'Password1!');
  await tester.tap(find.text(s('signIn')));
  await tester.pumpAndSettle();
}

void main() {
  group('failure kinds', () {
    test('a 429 is rate limited, a 401 is a session that ended, a 5xx is a server problem', () {
      expect(Failure.from(ApiException(429)), isA<RateLimitedFailure>());
      expect(Failure.from(ApiException(401)), isA<SessionEndedFailure>());
      expect(Failure.from(ApiException(500)), isA<ServerFailure>());
      expect(Failure.from(ApiException(503)), isA<ServerFailure>());
      expect(Failure.from(ApiException(422)), isA<RejectedFailure>());
    });

    test('anything the server did not answer is a network failure', () {
      expect(
        Failure.from(http.ClientException('no route to host')),
        isA<NetworkFailure>(),
      );
    });
  });

  group('the saved session', () {
    test('a server problem while refreshing keeps the saved token and reports the server problem', () async {
      final store = _MemoryStore()..m['flow_rt'] = 'abc';
      final api = _expiredClient(
        store,
        () => _json({
          'error': {'code': 'internal'},
        }, 503),
      );
      await expectLater(
        api.getDto('/documents'),
        throwsA(
          isA<ApiException>().having(
            Failure.from,
            'failure',
            isA<ServerFailure>(),
          ),
        ),
      );
      expect(store.m['flow_rt'], 'abc');
    });

    test('a rate-limited refresh during a request reports too many attempts and keeps the token', () async {
      final store = _MemoryStore()..m['flow_rt'] = 'abc';
      final api = _expiredClient(
        store,
        () => _json({
          'error': {'code': 'rate_limited'},
        }, 429),
      );
      await expectLater(
        api.getDto('/documents'),
        throwsA(
          isA<ApiException>().having(
            Failure.from,
            'failure',
            isA<RateLimitedFailure>(),
          ),
        ),
      );
      expect(store.m['flow_rt'], 'abc');
    });

    test('a refused refresh during a request reports that the session ended and drops the token', () async {
      final store = _MemoryStore()..m['flow_rt'] = 'abc';
      final api = _expiredClient(
        store,
        () => _json({
          'error': {'code': 'unauthorized'},
        }, 401),
      );
      await expectLater(
        api.getDto('/documents'),
        throwsA(
          isA<ApiException>().having(
            Failure.from,
            'failure',
            isA<SessionEndedFailure>(),
          ),
        ),
      );
      expect(store.m.containsKey('flow_rt'), isFalse);
    });

    test(
      'restore on a server problem returns false and keeps the token',
      () async {
        final store = _MemoryStore()..m['flow_rt'] = 'abc';
        final api = _expiredClient(
          store,
          () => _json({
            'error': {'code': 'internal'},
          }, 500),
        );
        expect(await api.restore(), isFalse);
        expect(store.m['flow_rt'], 'abc');
      },
    );
  });

  for (final lang in ['en', 'ar']) {
    final s = Strings(lang);
    void checkSignIn(
      String name,
      Future<http.Response> Function(http.Request) respond,
      String key, {
      String? notKey,
    }) {
      testWidgets('$lang: sign-in $name shows "${s(key)}"', (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(800, 2000);
        addTearDown(tester.view.reset);
        await _signInWith(tester, s, respond);
        expect(find.text(s(key)), findsOneWidget);
        if (notKey != null) {
          expect(
            find.text(s(notKey)),
            findsNothing,
            reason: 'a $name must not read as a wrong email or password',
          );
        }
      });
    }

    checkSignIn(
      'with too many attempts (429)',
      (req) async => _json({
        'error': {'code': 'rate_limited'},
      }, 429),
      'rateLimited',
      notKey: 'invalidLogin',
    );
    checkSignIn(
      'with a server problem (503)',
      (req) async => _json({
        'error': {'code': 'internal'},
      }, 503),
      'serverProblem',
      notKey: 'invalidLogin',
    );
    checkSignIn(
      'with no answer from the server',
      (req) async {
        throw http.ClientException('offline');
      },
      'network',
      notKey: 'invalidLogin',
    );
    checkSignIn(
      'with a wrong password (401)',
      (req) async => _json({
        'error': {'code': 'unauthorized'},
      }, 401),
      'invalidLogin',
    );
  }
}
