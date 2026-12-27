part of '../api_client.dart';

extension ApiClientAuth on ApiClient {
  Future<void> loadServer() async {
    if (baseUrl.isEmpty) {
      final saved = await _storage.read(AppConfig.serverKey) ?? '';
      if (AppConfig.isAllowedServer(saved)) baseUrl = saved.trim();
    }
  }

  Future<bool> restore() async {
    await loadServer();
    if (baseUrl.isEmpty) return false;
    try {
      return await _refresh();
    } on ApiException {
      return false;
    } catch (error) {
      if (_isTransport(error)) return false;
      rethrow;
    }
  }

  Future<void> useServer(String server) async {
    if (AppConfig.compiledApiUrl.isNotEmpty) return;
    if (!AppConfig.isAllowedServer(server)) throw ApiException(0);
    baseUrl = server.trim();
    await _storage.write(AppConfig.serverKey, baseUrl);
  }

  Future<void> register(
    String server, {
    required String fullName,
    required String email,
    required String password,
    required String departmentId,
    required String jobTitle,
    String? locale,
  }) async {
    await useServer(server);
    final response = await _http
        .post(
          _uri(ApiPaths.register),
          headers: const {'content-type': 'application/json'},
          body: jsonEncode({
            'fullName': fullName,
            'email': email,
            'password': password,
            'departmentId': departmentId,
            'jobTitle': jobTitle.trim(),
            'locale': ?locale,
          }),
        )
        .timeout(requestTimeout);
    await _takeSession(response, persist: false);
  }

  Future<List<dynamic>> registrationDepartments(String server) async {
    await useServer(server);
    return (await getDto(ApiPaths.registrationOptions))['departments']
        as List<dynamic>;
  }

  Future<String?> login(
    String server,
    String email,
    String password, {
    bool rememberMe = true,
  }) async {
    await useServer(server);
    final response = await _http
        .post(
          _uri(ApiPaths.login),
          headers: const {'content-type': 'application/json'},
          body: jsonEncode({
            'email': email,
            'password': password,
            'rememberMe': rememberMe,
          }),
        )
        .timeout(requestTimeout);
    if (response.statusCode == 200) {
      final body = PayloadDto.fromDynamic(
        jsonDecode(utf8.decode(response.bodyBytes)),
      );
      if (body.boolean('twoFactorRequired') == true) {
        return body.string('challengeToken');
      }
    }
    await _takeSession(response, persist: rememberMe);
    return null;
  }

  Future<void> verifyTotp(
    String challengeToken,
    String code, {
    bool rememberMe = true,
  }) async {
    final response = await _http
        .post(
          _uri(ApiPaths.loginTotp),
          headers: const {'content-type': 'application/json'},
          body: jsonEncode({
            'challengeToken': challengeToken,
            'code': code,
            'rememberMe': rememberMe,
          }),
        )
        .timeout(requestTimeout);
    await _takeSession(response, persist: rememberMe);
  }

  Future<void> logout() async {
    final token = await _readRefresh();
    if (token != null && baseUrl.isNotEmpty) {
      try {
        await _http
            .post(
              _uri(ApiPaths.logout),
              headers: {
                AppConfig.csrfHeader: AppConfig.csrfValue,
                'cookie': '${AppConfig.refreshCookie}=$token',
              },
            )
            .timeout(requestTimeout);
      } catch (e) { debugPrint('best-effort failed: '); }
    }
    await _storage.delete(AppConfig.refreshCookie);
    _sessionRefresh = null;
    _access = null;
  }
}
