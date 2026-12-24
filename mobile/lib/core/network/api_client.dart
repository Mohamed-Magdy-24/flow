import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/error/failure.dart';

/// Where the server address and refresh token are kept. Production uses the platform keystore.
abstract class TokenStore {
  Future<String?> read(String key);
  Future<void> write(String key, String value);
  Future<void> delete(String key);
}

class SecureTokenStore implements TokenStore {
  const SecureTokenStore();
  static const _s = FlutterSecureStorage();
  @override
  Future<String?> read(String key) => _s.read(key: key);
  @override
  Future<void> write(String key, String value) => _s.write(key: key, value: value);
  @override
  Future<void> delete(String key) => _s.delete(key: key);
}

class ApiClient {
  ApiClient({
    http.Client? client,
    TokenStore? storage,
    this.requestTimeout = const Duration(seconds: 20),
    this.transferTimeout = const Duration(seconds: 90),
    this.maxAttempts = 3,
    this.retryBaseDelay = const Duration(milliseconds: 300),
    Future<void> Function(Duration)? sleeper,
  })  : _http = client ?? http.Client(),
        _storage = storage ?? const SecureTokenStore(),
        _sleep = sleeper ?? ((d) => Future<void>.delayed(d));

  final http.Client _http;
  final TokenStore _storage;

  /// No call waits forever: a hung connection is a network failure the person
  /// can retry, not a spinner that never ends. File transfers get longer.
  final Duration requestTimeout;
  final Duration transferTimeout;

  /// Attempts for a call that is safe to repeat (a read, or a write carrying
  /// an idempotency key) when the transport itself fails -- a timeout or a
  /// dropped connection. A write without a key is never repeated: the first
  /// attempt may have landed, and repeating it could do the thing twice.
  final int maxAttempts;
  final Duration retryBaseDelay;
  final Future<void> Function(Duration) _sleep;

  bool _isTransport(Object e) => e is TimeoutException || e is http.ClientException;

  Future<void> _backoff(int attempt) => _sleep(retryBaseDelay * (1 << (attempt - 1)));

  /// The whole exchange under one deadline: sending and reading the answer.
  /// Timing out only the read would let a hung send wait forever.
  Future<http.Response> _exchange(http.BaseRequest req, Duration timeout) async {
    Future<http.Response> run() async => http.Response.fromStream(await _http.send(req));
    return run().timeout(timeout);
  }
  String? _access;
  /// Refresh token of a "remember me off" session: held for this run only, never written to the keystore.
  String? _sessionRefresh;
  String baseUrl = AppConfig.compiledApiUrl;

  Uri _uri(String path) => Uri.parse('${baseUrl.replaceAll(RegExp(r'/+$'), '')}${AppConfig.apiPrefix}$path');

  Future<void> loadServer() async {
    if (baseUrl.isEmpty) {
      final saved = await _storage.read(AppConfig.serverKey) ?? '';
      // An address saved before the https rule is not used.
      if (AppConfig.isAllowedServer(saved)) baseUrl = saved.trim();
    }
  }

  /// Signs back in from the saved refresh token. A failed try returns false and keeps the token when the cause is temporary.
  Future<bool> restore() async {
    await loadServer();
    if (baseUrl.isEmpty) return false;
    try {
      return await _refresh();
    } on ApiException {
      return false;
    } catch (e) {
      // A timeout or dropped connection at start-up is not a sign-out: the
      // saved token stays, and the person can sign in or retry.
      if (_isTransport(e)) return false;
      rethrow;
    }
  }

  /// Remembers the typed server address. Does nothing when the address is compiled in.
  Future<void> useServer(String server) async {
    if (AppConfig.compiledApiUrl.isNotEmpty) return;
    if (!AppConfig.isAllowedServer(server)) throw ApiException(0);
    baseUrl = server.trim();
    await _storage.write(AppConfig.serverKey, baseUrl);
  }

  /// Creates a zero-permission account (same call as the web form) and signs it in.
  Future<void> register(String server, {required String fullName, required String email, required String password, required String departmentId, required String jobTitle, String? locale}) async {
    await useServer(server);
    final res = await _http.post(_uri(ApiPaths.register), headers: {'content-type': 'application/json'}, body: jsonEncode({'fullName': fullName, 'email': email, 'password': password, 'departmentId': departmentId, 'jobTitle': jobTitle.trim(), 'locale': ?locale})).timeout(requestTimeout);
    // Sign-up is session-only: the refresh token is held for this run and not written to the keystore.
    // Keeping the sign-in past a restart is an explicit "remember me" choice at sign-in.
    await _takeSession(res, persist: false);
  }

  /// Public list the registration form offers: departments of active factories.
  Future<List<dynamic>> registrationDepartments(String server) async {
    await useServer(server);
    return (await getMap(ApiPaths.registrationOptions))['departments'] as List<dynamic>;
  }

  /// Signs in with email and password. Returns a challenge token when the account still owes a
  /// second-factor code (nothing is signed in yet), or null when the session is complete.
  Future<String?> login(String server, String email, String password, {bool rememberMe = true}) async {
    await useServer(server);
    final res = await _http.post(_uri(ApiPaths.login), headers: {'content-type': 'application/json'}, body: jsonEncode({'email': email, 'password': password, 'rememberMe': rememberMe})).timeout(requestTimeout);
    if (res.statusCode == 200) {
      final body = jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
      if (body['twoFactorRequired'] == true) return body['challengeToken'] as String?;
    }
    await _takeSession(res, persist: rememberMe);
    return null;
  }

  /// The second half of sign-in: a TOTP code, or a single-use recovery code, against the challenge.
  Future<void> verifyTotp(String challengeToken, String code, {bool rememberMe = true}) async {
    final res = await _http.post(_uri(ApiPaths.loginTotp),
        headers: {'content-type': 'application/json'},
        body: jsonEncode({'challengeToken': challengeToken, 'code': code, 'rememberMe': rememberMe})).timeout(requestTimeout);
    await _takeSession(res, persist: rememberMe);
  }

  Future<void> logout() async {
    final token = await _readRefresh();
    if (token != null && baseUrl.isNotEmpty) {
      try {
        await _http.post(_uri(ApiPaths.logout), headers: {AppConfig.csrfHeader: AppConfig.csrfValue, 'cookie': '${AppConfig.refreshCookie}=$token'}).timeout(requestTimeout);
      } catch (_) {/* signing out locally is enough */}
    }
    await _storage.delete(AppConfig.refreshCookie);
    _sessionRefresh = null;
    _access = null;
  }

  Future<void> _takeSession(http.Response res, {bool persist = true}) async {
    if (res.statusCode != 200 && res.statusCode != 201) throw ApiException(res.statusCode, _decode(res));
    // A null token (registration for an email that already has an account) signs nothing in.
    _access = (jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>)['accessToken'] as String?;
    final cookie = RegExp('${AppConfig.refreshCookie}=([^;]+)').firstMatch(res.headers['set-cookie'] ?? '');
    // "Remember me" off: the refresh token lives only in memory, so closing the app signs out.
    if (cookie != null) {
      // A session-only sign-in also drops a token an earlier "remember me" sign-in left in the keystore.
      if (persist) { await _storage.write(AppConfig.refreshCookie, cookie.group(1)!); } else { await _storage.delete(AppConfig.refreshCookie); }
      _sessionRefresh = persist ? null : cookie.group(1);
    }
  }

  /// The refresh token of the current session, remembered in the keystore or held for this run only.
  Future<String?> _readRefresh() async => _sessionRefresh ?? await _storage.read(AppConfig.refreshCookie);

  Future<bool> _refresh() async {
    final token = await _readRefresh();
    if (token == null) return false;
    final res = await _http.post(_uri(ApiPaths.refresh), headers: {AppConfig.csrfHeader: AppConfig.csrfValue, 'cookie': '${AppConfig.refreshCookie}=$token'}).timeout(requestTimeout);
    if (res.statusCode != 200) {
      // Only a refusal ends the session. A rate limit or server error keeps the saved token and reports its cause.
      if (res.statusCode == 401 || res.statusCode == 403) { await _storage.delete(AppConfig.refreshCookie); _sessionRefresh = null; }
      if (res.statusCode == 429 || res.statusCode >= 500) throw ApiException(res.statusCode, _decode(res));
      return false;
    }
    // A session-only ("remember me" off) login keeps its rotated token in memory too.
    await _takeSession(res, persist: _sessionRefresh == null);
    return true;
  }

  Map<String, dynamic>? _decode(http.Response r) {
    try {
      final v = jsonDecode(utf8.decode(r.bodyBytes));
      return v is Map<String, dynamic> ? v : null;
    } catch (_) {
      return null;
    }
  }

  Future<dynamic> _send(String method, String path, {Object? body, String? idempotencyKey}) async {
    // Safe to repeat: a read changes nothing, and a keyed write replays on
    // the server instead of landing twice. Everything else gets one attempt.
    final repeatable = method == 'GET' || method == 'HEAD' || idempotencyKey != null;
    var refreshed = false;
    var attempt = 0;
    while (true) {
      attempt++;
      final http.Response res;
      try {
        res = await _sendOnce(method, path, body: body, idempotencyKey: idempotencyKey);
      } catch (e) {
        if (repeatable && _isTransport(e) && attempt < maxAttempts) {
          await _backoff(attempt);
          continue;
        }
        rethrow;
      }
      if (res.statusCode == 401 && !refreshed && await _refresh()) {
        refreshed = true;
        attempt = 0;
        continue;
      }
      if (res.statusCode >= 400) throw ApiException(res.statusCode, _decode(res));
      return res.bodyBytes.isEmpty ? null : jsonDecode(utf8.decode(res.bodyBytes));
    }
  }

  Future<http.Response> _sendOnce(String method, String path, {Object? body, String? idempotencyKey}) async {
    final req = http.Request(method, _uri(path));
    if (_access != null) req.headers['authorization'] = 'Bearer $_access';
    // One key per intended creation: the retry after a refresh (and any later
    // retry the caller makes with the same key and body) replays the first
    // answer instead of creating a duplicate.
    if (idempotencyKey != null) req.headers['idempotency-key'] = idempotencyKey;
    // Factory switch: only the document lists and dashboards read it, like the web header.
    if (activeSite != null && AppConfig.activeSitePaths.any(path.startsWith)) req.headers[AppConfig.activeSiteHeader] = activeSite!;
    // The server tells this device's session apart from the others by the refresh cookie, so the session calls carry it.
    if (AppConfig.carriesSessionCookie(path)) {
      final token = await _readRefresh();
      if (token != null) { req.headers['cookie'] = '${AppConfig.refreshCookie}=$token'; req.headers[AppConfig.csrfHeader] = AppConfig.csrfValue; }
    }
    if (body != null) {
      req.headers['content-type'] = 'application/json';
      req.body = jsonEncode(body);
    }
    return _exchange(req, requestTimeout);
  }

  /// Factory chosen in the switcher; null means all factories.
  String? activeSite;

  Future<void> put(String path, Object body) => _send('PUT', path, body: body);

  /// Multipart upload of one file under the part name the server expects.
  Future<Map<String, dynamic>> uploadMap(String path, String filename, List<int> bytes, {Map<String, String> fields = const {}, bool retried = false}) async {
    final req = http.MultipartRequest('POST', _uri(path));
    if (_access != null) req.headers['authorization'] = 'Bearer $_access';
    fields.forEach((k, v) => req.fields[k] = v);
    req.files.add(http.MultipartFile.fromBytes('file', bytes, filename: filename));
    final res = await _exchange(req, transferTimeout);
    if (res.statusCode == 401 && !retried && await _refresh()) return uploadMap(path, filename, bytes, fields: fields, retried: true);
    if (res.statusCode >= 400) throw ApiException(res.statusCode, _decode(res));
    return res.bodyBytes.isEmpty ? <String, dynamic>{} : jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  /// Authenticated file download. A read, so a timeout or dropped
  /// connection is retried the same way a JSON read is.
  Future<List<int>> download(String path, {bool retried = false, int attempt = 1}) async {
    final req = http.Request('GET', _uri(path));
    if (_access != null) req.headers['authorization'] = 'Bearer $_access';
    final http.Response res;
    try {
      res = await _exchange(req, transferTimeout);
    } catch (e) {
      if (_isTransport(e) && attempt < maxAttempts) {
        await _backoff(attempt);
        return download(path, retried: retried, attempt: attempt + 1);
      }
      rethrow;
    }
    if (res.statusCode == 401 && !retried && await _refresh()) return download(path, retried: true);
    if (res.statusCode >= 400) throw ApiException(res.statusCode, _decode(res));
    return res.bodyBytes;
  }
  Future<void> patch(String path, Object body) => _send('PATCH', path, body: body);

  /// A delete may carry a body naming exactly what goes (a push token, for
  /// one); without one it is the plain delete it always was.
  Future<void> delete(String path, {Object? body}) => _send('DELETE', path, body: body);

  /// Changes the password. The server signs out every other device and answers with this device's new session.
  Future<void> changePassword(String current, String next) async {
    final token = await _readRefresh();
    final res = await _http.post(_uri(ApiPaths.password), headers: {'content-type': 'application/json', 'authorization': 'Bearer ${_access ?? ''}', AppConfig.csrfHeader: AppConfig.csrfValue, if (token != null) 'cookie': '${AppConfig.refreshCookie}=$token'}, body: jsonEncode({'currentPassword': current, 'newPassword': next})).timeout(requestTimeout);
    await _takeSession(res);
  }
  Future<Map<String, dynamic>> getMap(String path) async => (await _send('GET', path)) as Map<String, dynamic>;
  Future<void> post(String path, Object body, {String? idempotencyKey}) => _send('POST', path, body: body, idempotencyKey: idempotencyKey);
  Future<Map<String, dynamic>> postMap(String path, Object body, {String? idempotencyKey}) async =>
      (await _send('POST', path, body: body, idempotencyKey: idempotencyKey)) as Map<String, dynamic>;

  /// Live notification pings, the same channel the web uses: a single-use ticket
  /// from the authenticated API, then a socket that only ever says "something
  /// changed". Reconnects with backoff up to 30s and pings once after a reopen,
  /// because pings sent while the socket was down are lost. No polling, no
  /// payload on the wire — the counters refetch through the normal API.
  Stream<void> realtimePings() {
    // A controller, not async*: cancelling must also cancel the backoff
    // timer and close the socket at once, or a disposed shell leaves a
    // pending timer behind (the widget tests caught exactly that).
    late StreamController<void> controller;
    var stopped = false;
    WebSocket? activeSocket;
    Timer? backoffTimer;
    Completer<void>? backoffDone;
    Future<void> backoff(Duration delay) {
      backoffDone = Completer<void>();
      backoffTimer = Timer(delay, () {
        if (!(backoffDone?.isCompleted ?? true)) backoffDone!.complete();
      });
      return backoffDone!.future;
    }
    Future<void> run() async {
      var attempts = 0;
      var openedBefore = false;
      while (!stopped) {
        WebSocket? socket;
        try {
          if (baseUrl.isEmpty || _access == null) {
            throw StateError('not signed in');
          }
          final ticket =
              (await postMap('/realtime/ticket', const {}))['ticket'] as String;
          final wsBase = baseUrl
              .replaceAll(RegExp(r'/+$'), '')
              .replaceFirst(RegExp(r'^http'), 'ws');
          socket = await WebSocket.connect(
            '$wsBase${AppConfig.apiPrefix}/ws?ticket=${Uri.encodeQueryComponent(ticket)}',
          ).timeout(requestTimeout);
          activeSocket = socket;
          if (stopped) return;
          attempts = 0;
          if (openedBefore) controller.add(null);
          openedBefore = true;
          await for (final message in socket) {
            if (stopped) return;
            try {
              if (message is String &&
                  (jsonDecode(message) as Map)['type'] == 'ping') {
                controller.add(null);
              }
            } catch (_) {
              // Not JSON, or not a ping: nothing to refresh.
            }
          }
        } catch (_) {
          // fall through to the backoff below
        } finally {
          if (identical(activeSocket, socket)) activeSocket = null;
          await socket?.close();
        }
        if (stopped) return;
        attempts += 1;
        await backoff(
          Duration(milliseconds: attempts >= 5 ? 30000 : 1000 * (1 << attempts)),
        );
      }
    }
    controller = StreamController<void>(
      onListen: () => unawaited(run()),
      onCancel: () {
        stopped = true;
        backoffTimer?.cancel();
        if (!(backoffDone?.isCompleted ?? true)) backoffDone!.complete();
        unawaited(activeSocket?.close() ?? Future<void>.value());
      },
    );
    return controller.stream;
  }
}
