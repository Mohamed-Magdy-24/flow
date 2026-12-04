import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class ApiException implements Exception {
  ApiException(this.status, [this.body]);
  final int status;
  final Map<String, dynamic>? body;
}

/// Where the API lives: compiled in with --dart-define=API_URL, otherwise typed once at sign-in.
const String compiledApiUrl = String.fromEnvironment('API_URL');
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
  String baseUrl = compiledApiUrl;

  Uri _uri(String path) => Uri.parse('${baseUrl.replaceAll(RegExp(r'/+$'), '')}/api/v1$path');

  Future<void> loadServer() async {
    if (baseUrl.isEmpty) baseUrl = await _storage.read('server') ?? '';
  }

  Future<bool> restore() async {
    await loadServer();
    return baseUrl.isNotEmpty && await _refresh();
  }

  /// Remembers the typed server address. Does nothing when the address is compiled in.
  Future<void> useServer(String server) async {
    if (compiledApiUrl.isNotEmpty) return;
    baseUrl = server.trim();
    await _storage.write('server', baseUrl);
  }

  /// Creates a zero-permission account (same call as the web form) and signs it in.
  Future<void> register(String server, {required String fullName, required String email, required String password, required String departmentId, String? jobTitle}) async {
    await useServer(server);
    final res = await _http.post(_uri('/auth/register'), headers: {'content-type': 'application/json'}, body: jsonEncode({'fullName': fullName, 'email': email, 'password': password, 'departmentId': departmentId}));
    await _takeSession(res);
    if (jobTitle != null && jobTitle.trim().isNotEmpty) {
      try {
        await _send('PATCH', '/me', body: {'jobTitle': jobTitle.trim()});
      } catch (_) {/* the account exists; the position can be set later */}
    }
  }

  /// Public list the registration form offers: departments of active factories.
  Future<List<dynamic>> registrationDepartments(String server) async {
    await useServer(server);
    return (await getMap('/auth/registration-options'))['departments'] as List<dynamic>;
  }

  Future<void> login(String server, String email, String password) async {
    await useServer(server);
    final res = await _http.post(_uri('/auth/login'), headers: {'content-type': 'application/json'}, body: jsonEncode({'email': email, 'password': password}));
    await _takeSession(res);
  }

  Future<void> logout() async {
    final token = await _storage.read(_refreshCookie);
    if (token != null && baseUrl.isNotEmpty) {
      try {
        await _http.post(_uri('/auth/logout'), headers: {_csrfHeader: _csrfValue, 'cookie': '$_refreshCookie=$token'});
      } catch (_) {/* signing out locally is enough */}
    }
    await _storage.delete(_refreshCookie);
    _access = null;
  }

  Future<void> _takeSession(http.Response res) async {
    if (res.statusCode != 200 && res.statusCode != 201) throw ApiException(res.statusCode, _decode(res));
    _access = (jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>)['accessToken'] as String;
    final cookie = RegExp('$_refreshCookie=([^;]+)').firstMatch(res.headers['set-cookie'] ?? '');
    if (cookie != null) await _storage.write(_refreshCookie, cookie.group(1)!);
  }

  Future<bool> _refresh() async {
    final token = await _storage.read(_refreshCookie);
    if (token == null) return false;
    final res = await _http.post(_uri('/auth/refresh'), headers: {_csrfHeader: _csrfValue, 'cookie': '$_refreshCookie=$token'});
    if (res.statusCode != 200) {
      await _storage.delete(_refreshCookie);
      return false;
    }
    await _takeSession(res);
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
    if (body != null) {
      req.headers['content-type'] = 'application/json';
      req.body = jsonEncode(body);
    }
    final res = await http.Response.fromStream(await _http.send(req));
    if (res.statusCode == 401 && !retried && await _refresh()) return _send(method, path, body: body, retried: true);
    if (res.statusCode >= 400) throw ApiException(res.statusCode, _decode(res));
    return res.bodyBytes.isEmpty ? null : jsonDecode(utf8.decode(res.bodyBytes));
  }

  Future<Map<String, dynamic>> getMap(String path) async => (await _send('GET', path)) as Map<String, dynamic>;
  Future<void> post(String path, Object body) => _send('POST', path, body: body);
}
