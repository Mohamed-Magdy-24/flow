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

class ApiClient {
  ApiClient({http.Client? client, FlutterSecureStorage? storage})
      : _http = client ?? http.Client(),
        _storage = storage ?? const FlutterSecureStorage();

  final http.Client _http;
  final FlutterSecureStorage _storage;
  String? _access;
  String baseUrl = compiledApiUrl;

  Uri _uri(String path) => Uri.parse('${baseUrl.replaceAll(RegExp(r'/+$'), '')}/api/v1$path');

  Future<void> loadServer() async {
    if (baseUrl.isEmpty) baseUrl = await _storage.read(key: 'server') ?? '';
  }

  Future<bool> restore() async {
    await loadServer();
    return baseUrl.isNotEmpty && await _refresh();
  }

  Future<void> login(String server, String email, String password) async {
    if (compiledApiUrl.isEmpty) {
      baseUrl = server.trim();
      await _storage.write(key: 'server', value: baseUrl);
    }
    final res = await _http.post(_uri('/auth/login'), headers: {'content-type': 'application/json'}, body: jsonEncode({'email': email, 'password': password}));
    await _takeSession(res);
  }

  Future<void> logout() async {
    final token = await _storage.read(key: _refreshCookie);
    if (token != null && baseUrl.isNotEmpty) {
      try {
        await _http.post(_uri('/auth/logout'), headers: {_csrfHeader: _csrfValue, 'cookie': '$_refreshCookie=$token'});
      } catch (_) {/* signing out locally is enough */}
    }
    await _storage.delete(key: _refreshCookie);
    _access = null;
  }

  Future<void> _takeSession(http.Response res) async {
    if (res.statusCode != 200) throw ApiException(res.statusCode, _decode(res));
    _access = (jsonDecode(res.body) as Map<String, dynamic>)['accessToken'] as String;
    final cookie = RegExp('$_refreshCookie=([^;]+)').firstMatch(res.headers['set-cookie'] ?? '');
    if (cookie != null) await _storage.write(key: _refreshCookie, value: cookie.group(1));
  }

  Future<bool> _refresh() async {
    final token = await _storage.read(key: _refreshCookie);
    if (token == null) return false;
    final res = await _http.post(_uri('/auth/refresh'), headers: {_csrfHeader: _csrfValue, 'cookie': '$_refreshCookie=$token'});
    if (res.statusCode != 200) {
      await _storage.delete(key: _refreshCookie);
      return false;
    }
    await _takeSession(res);
    return true;
  }

  Map<String, dynamic>? _decode(http.Response r) {
    try {
      final v = jsonDecode(r.body);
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
    return res.body.isEmpty ? null : jsonDecode(res.body);
  }

  Future<Map<String, dynamic>> getMap(String path) async => (await _send('GET', path)) as Map<String, dynamic>;
  Future<void> post(String path, Object body) => _send('POST', path, body: body);
}
