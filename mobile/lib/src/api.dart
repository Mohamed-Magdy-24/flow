import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class ApiException implements Exception {
  ApiException(this.status, [this.body]);
  final int status;
  final Map<String, dynamic>? body;
}

/// Why a request failed, so each cause gets its own sentence. Anything the server did not answer is a network failure.
enum FailureKind { network, rateLimited, sessionEnded, serverProblem, other }

FailureKind failureKind(Object error) {
  if (error is! ApiException) return FailureKind.network;
  if (error.status == 429) return FailureKind.rateLimited;
  if (error.status == 401) return FailureKind.sessionEnded;
  if (error.status >= 500) return FailureKind.serverProblem;
  return FailureKind.other;
}

/// Where the API lives: compiled in with --dart-define=API_URL, otherwise typed once at sign-in.
const String compiledApiUrl = String.fromEnvironment('API_URL');

/// True only in the emulator build, which may reach the emulator's own host over plain http.
const bool emulatorBuild = bool.fromEnvironment('FLOW_EMULATOR_BUILD');

/// Passwords and tokens only travel to an https address. Plain http is allowed in the emulator build alone, and only to the emulator's loopback hosts.
bool isAllowedServer(String server, {bool emulator = emulatorBuild}) {
  final uri = Uri.tryParse(server.trim());
  if (uri == null || uri.host.isEmpty) return false;
  if (uri.scheme == 'https') return true;
  return emulator && uri.scheme == 'http' && const {'10.0.2.2', 'localhost', '127.0.0.1'}.contains(uri.host);
}
const String _csrfHeader = 'x-requested-with';
const String _csrfValue = 'flow';
const String _refreshCookie = 'flow_rt';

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
  ApiClient({http.Client? client, TokenStore? storage})
      : _http = client ?? http.Client(),
        _storage = storage ?? const SecureTokenStore();

  final http.Client _http;
  final TokenStore _storage;
  String? _access;
  /// Refresh token of a "remember me off" session: held for this run only, never written to the keystore.
  String? _sessionRefresh;
  String baseUrl = compiledApiUrl;

  Uri _uri(String path) => Uri.parse('${baseUrl.replaceAll(RegExp(r'/+$'), '')}/api/v1$path');

  Future<void> loadServer() async {
    if (baseUrl.isEmpty) {
      final saved = await _storage.read('server') ?? '';
      // An address saved before the https rule is not used.
      if (isAllowedServer(saved)) baseUrl = saved.trim();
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
    }
  }

  /// Remembers the typed server address. Does nothing when the address is compiled in.
  Future<void> useServer(String server) async {
    if (compiledApiUrl.isNotEmpty) return;
    if (!isAllowedServer(server)) throw ApiException(0);
    baseUrl = server.trim();
    await _storage.write('server', baseUrl);
  }

  /// Creates a zero-permission account (same call as the web form) and signs it in.
  Future<void> register(String server, {required String fullName, required String email, required String password, required String departmentId, required String jobTitle, String? locale}) async {
    await useServer(server);
    final res = await _http.post(_uri('/auth/register'), headers: {'content-type': 'application/json'}, body: jsonEncode({'fullName': fullName, 'email': email, 'password': password, 'departmentId': departmentId, 'jobTitle': jobTitle.trim(), 'locale': ?locale}));
    // Sign-up is session-only: the refresh token is held for this run and not written to the keystore.
    // Keeping the sign-in past a restart is an explicit "remember me" choice at sign-in.
    await _takeSession(res, persist: false);
  }

  /// Public list the registration form offers: departments of active factories.
  Future<List<dynamic>> registrationDepartments(String server) async {
    await useServer(server);
    return (await getMap('/auth/registration-options'))['departments'] as List<dynamic>;
  }

  Future<void> login(String server, String email, String password, {bool rememberMe = true}) async {
    await useServer(server);
    final res = await _http.post(_uri('/auth/login'), headers: {'content-type': 'application/json'}, body: jsonEncode({'email': email, 'password': password, 'rememberMe': rememberMe}));
    await _takeSession(res, persist: rememberMe);
  }

  Future<void> logout() async {
    final token = await _readRefresh();
    if (token != null && baseUrl.isNotEmpty) {
      try {
        await _http.post(_uri('/auth/logout'), headers: {_csrfHeader: _csrfValue, 'cookie': '$_refreshCookie=$token'});
      } catch (_) {/* signing out locally is enough */}
    }
    await _storage.delete(_refreshCookie);
    _sessionRefresh = null;
    _access = null;
  }

  Future<void> _takeSession(http.Response res, {bool persist = true}) async {
    if (res.statusCode != 200 && res.statusCode != 201) throw ApiException(res.statusCode, _decode(res));
    // A null token (registration for an email that already has an account) signs nothing in.
    _access = (jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>)['accessToken'] as String?;
    final cookie = RegExp('$_refreshCookie=([^;]+)').firstMatch(res.headers['set-cookie'] ?? '');
    // "Remember me" off: the refresh token lives only in memory, so closing the app signs out.
    if (cookie != null) {
      // A session-only sign-in also drops a token an earlier "remember me" sign-in left in the keystore.
      if (persist) { await _storage.write(_refreshCookie, cookie.group(1)!); } else { await _storage.delete(_refreshCookie); }
      _sessionRefresh = persist ? null : cookie.group(1);
    }
  }

  /// The refresh token of the current session, remembered in the keystore or held for this run only.
  Future<String?> _readRefresh() async => _sessionRefresh ?? await _storage.read(_refreshCookie);

  Future<bool> _refresh() async {
    final token = await _readRefresh();
    if (token == null) return false;
    final res = await _http.post(_uri('/auth/refresh'), headers: {_csrfHeader: _csrfValue, 'cookie': '$_refreshCookie=$token'});
    if (res.statusCode != 200) {
      // Only a refusal ends the session. A rate limit or server error keeps the saved token and reports its cause.
      if (res.statusCode == 401 || res.statusCode == 403) { await _storage.delete(_refreshCookie); _sessionRefresh = null; }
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

  Future<dynamic> _send(String method, String path, {Object? body, bool retried = false}) async {
    final req = http.Request(method, _uri(path));
    if (_access != null) req.headers['authorization'] = 'Bearer $_access';
    // Factory switch: only the document lists and dashboards read it, like the web header.
    if (activeSite != null && (path.startsWith('/documents?') || path.startsWith('/inbox') || path.startsWith('/dashboards/'))) req.headers['x-active-site'] = activeSite!;
    // The server tells this device's session apart from the others by the refresh cookie, so the session calls carry it.
    if (path.startsWith('/me/sessions') || path == '/me/password') {
      final token = await _readRefresh();
      if (token != null) { req.headers['cookie'] = '$_refreshCookie=$token'; req.headers[_csrfHeader] = _csrfValue; }
    }
    if (body != null) {
      req.headers['content-type'] = 'application/json';
      req.body = jsonEncode(body);
    }
    final res = await http.Response.fromStream(await _http.send(req));
    if (res.statusCode == 401 && !retried && await _refresh()) return _send(method, path, body: body, retried: true);
    if (res.statusCode >= 400) throw ApiException(res.statusCode, _decode(res));
    return res.bodyBytes.isEmpty ? null : jsonDecode(utf8.decode(res.bodyBytes));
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
    final res = await http.Response.fromStream(await _http.send(req));
    if (res.statusCode == 401 && !retried && await _refresh()) return uploadMap(path, filename, bytes, fields: fields, retried: true);
    if (res.statusCode >= 400) throw ApiException(res.statusCode, _decode(res));
    return res.bodyBytes.isEmpty ? <String, dynamic>{} : jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
  }

  /// Authenticated file download.
  Future<List<int>> download(String path, {bool retried = false}) async {
    final req = http.Request('GET', _uri(path));
    if (_access != null) req.headers['authorization'] = 'Bearer $_access';
    final res = await http.Response.fromStream(await _http.send(req));
    if (res.statusCode == 401 && !retried && await _refresh()) return download(path, retried: true);
    if (res.statusCode >= 400) throw ApiException(res.statusCode, _decode(res));
    return res.bodyBytes;
  }
  Future<void> patch(String path, Object body) => _send('PATCH', path, body: body);
  Future<void> delete(String path) => _send('DELETE', path);

  /// Changes the password. The server signs out every other device and answers with this device's new session.
  Future<void> changePassword(String current, String next) async {
    final token = await _readRefresh();
    final res = await _http.post(_uri('/me/password'), headers: {'content-type': 'application/json', 'authorization': 'Bearer ${_access ?? ''}', _csrfHeader: _csrfValue, if (token != null) 'cookie': '$_refreshCookie=$token'}, body: jsonEncode({'currentPassword': current, 'newPassword': next}));
    await _takeSession(res);
  }
  Future<Map<String, dynamic>> getMap(String path) async => (await _send('GET', path)) as Map<String, dynamic>;
  Future<void> post(String path, Object body) => _send('POST', path, body: body);
  Future<Map<String, dynamic>> postMap(String path, Object body) async => (await _send('POST', path, body: body)) as Map<String, dynamic>;
}
