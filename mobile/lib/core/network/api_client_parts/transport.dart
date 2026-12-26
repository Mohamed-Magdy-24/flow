part of '../api_client.dart';

extension ApiClientTransport on ApiClient {
  Future<void> _takeSession(
    http.Response response, {
    bool persist = true,
  }) async {
    if (response.statusCode != 200 && response.statusCode != 201) {
      throw ApiException(response.statusCode, _decode(response));
    }
    _access =
        PayloadDto.fromDynamic(
              jsonDecode(utf8.decode(response.bodyBytes)),
            )['accessToken']
            as String?;
    final cookie = RegExp('${AppConfig.refreshCookie}=([^;]+)')
        .firstMatch(response.headers['set-cookie'] ?? '');
    if (cookie != null) {
      if (persist) {
        await _storage.write(AppConfig.refreshCookie, cookie.group(1)!);
      } else {
        await _storage.delete(AppConfig.refreshCookie);
      }
      _sessionRefresh = persist ? null : cookie.group(1);
    }
  }

  Future<String?> _readRefresh() async =>
      _sessionRefresh ?? await _storage.read(AppConfig.refreshCookie);

  Future<bool> _refresh() async {
    final token = await _readRefresh();
    if (token == null) return false;
    final response = await _http
        .post(
          _uri(ApiPaths.refresh),
          headers: {
            AppConfig.csrfHeader: AppConfig.csrfValue,
            'cookie': '${AppConfig.refreshCookie}=$token',
          },
        )
        .timeout(requestTimeout);
    if (response.statusCode != 200) {
      if (response.statusCode == 401 || response.statusCode == 403) {
        await _storage.delete(AppConfig.refreshCookie);
        _sessionRefresh = null;
      }
      if (response.statusCode == 429 || response.statusCode >= 500) {
        throw ApiException(response.statusCode, _decode(response));
      }
      return false;
    }
    await _takeSession(response, persist: _sessionRefresh == null);
    return true;
  }

  Future<dynamic> _send(
    String method,
    String path, {
    Object? body,
    String? idempotencyKey,
  }) async {
    final repeatable =
        method == 'GET' || method == 'HEAD' || idempotencyKey != null;
    var refreshed = false;
    var attempt = 0;
    while (true) {
      attempt++;
      late http.Response response;
      try {
        response = await _sendOnce(
          method,
          path,
          body: body,
          idempotencyKey: idempotencyKey,
        );
      } catch (error) {
        if (repeatable && _isTransport(error) && attempt < maxAttempts) {
          await _backoff(attempt);
          continue;
        }
        rethrow;
      }
      if (response.statusCode == 401 && !refreshed && await _refresh()) {
        refreshed = true;
        attempt = 0;
        continue;
      }
      if (response.statusCode >= 400) {
        throw ApiException(response.statusCode, _decode(response));
      }
      return response.bodyBytes.isEmpty
          ? null
          : jsonDecode(utf8.decode(response.bodyBytes));
    }
  }

  Future<http.Response> _sendOnce(
    String method,
    String path, {
    Object? body,
    String? idempotencyKey,
  }) async {
    final request = http.Request(method, _uri(path));
    if (_access != null) {
      request.headers['authorization'] = 'Bearer $_access';
    }
    if (idempotencyKey != null) {
      request.headers['idempotency-key'] = idempotencyKey;
    }
    if (activeSite != null && AppConfig.activeSitePaths.any(path.startsWith)) {
      request.headers[AppConfig.activeSiteHeader] = activeSite!;
    }
    if (AppConfig.carriesSessionCookie(path)) {
      final token = await _readRefresh();
      if (token != null) {
        request.headers['cookie'] = '${AppConfig.refreshCookie}=$token';
        request.headers[AppConfig.csrfHeader] = AppConfig.csrfValue;
      }
    }
    if (body != null) {
      request.headers['content-type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    return _exchange(request, requestTimeout);
  }

  Future<void> put(String path, Object body) => _send('PUT', path, body: body);
}
