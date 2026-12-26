part of '../api_client.dart';

extension ApiClientPublic on ApiClient {
  Future<Map<String, dynamic>> uploadMap(
    String path,
    String filename,
    List<int> bytes, {
    Map<String, String> fields = const {},
    bool retried = false,
  }) async {
    final request = http.MultipartRequest('POST', _uri(path));
    if (_access != null) {
      request.headers['authorization'] = 'Bearer $_access';
    }
    fields.forEach((key, value) => request.fields[key] = value);
    request.files.add(
      http.MultipartFile.fromBytes('file', bytes, filename: filename),
    );
    final response = await _exchange(request, transferTimeout);
    if (response.statusCode == 401 && !retried && await _refresh()) {
      return uploadMap(path, filename, bytes, fields: fields, retried: true);
    }
    if (response.statusCode >= 400) {
      throw ApiException(response.statusCode, _decode(response));
    }
    return response.bodyBytes.isEmpty
        ? <String, dynamic>{}
        : jsonDecode(utf8.decode(response.bodyBytes)) as Map<String, dynamic>;
  }

  Future<List<int>> download(
    String path, {
    bool retried = false,
    int attempt = 1,
  }) async {
    final request = http.Request('GET', _uri(path));
    if (_access != null) {
      request.headers['authorization'] = 'Bearer $_access';
    }
    late http.Response response;
    try {
      response = await _exchange(request, transferTimeout);
    } catch (error) {
      if (_isTransport(error) && attempt < maxAttempts) {
        await _backoff(attempt);
        return download(path, retried: retried, attempt: attempt + 1);
      }
      rethrow;
    }
    if (response.statusCode == 401 && !retried && await _refresh()) {
      return download(path, retried: true);
    }
    if (response.statusCode >= 400) {
      throw ApiException(response.statusCode, _decode(response));
    }
    return response.bodyBytes;
  }

  Future<void> patch(String path, Object body) =>
      _send('PATCH', path, body: body);

  Future<void> delete(String path, {Object? body}) =>
      _send('DELETE', path, body: body);

  Future<void> changePassword(String current, String next) async {
    final token = await _readRefresh();
    final response = await _http
        .post(
          _uri(ApiPaths.password),
          headers: {
            'content-type': 'application/json',
            'authorization': 'Bearer ${_access ?? ''}',
            AppConfig.csrfHeader: AppConfig.csrfValue,
            if (token != null) 'cookie': '${AppConfig.refreshCookie}=$token',
          },
          body: jsonEncode({'currentPassword': current, 'newPassword': next}),
        )
        .timeout(requestTimeout);
    await _takeSession(response);
  }

  Future<Map<String, dynamic>> getMap(String path) async =>
      (await _send('GET', path)) as Map<String, dynamic>;

  Future<void> post(String path, Object body, {String? idempotencyKey}) =>
      _send('POST', path, body: body, idempotencyKey: idempotencyKey);

  Future<Map<String, dynamic>> postMap(
    String path,
    Object body, {
    String? idempotencyKey,
  }) async =>
      (await _send('POST', path, body: body, idempotencyKey: idempotencyKey))
          as Map<String, dynamic>;
}
