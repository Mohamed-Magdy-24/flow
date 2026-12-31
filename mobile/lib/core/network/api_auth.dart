import 'dart:convert';

import 'package:flutter/foundation.dart';

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/network/api_requests.dart';
import 'package:flow_mobile/core/network/api_transport.dart';

/// Signing in and out, registering, and choosing the server.
class ApiAuth {
  ApiAuth(this._transport, this._requests);

  final ApiTransport _transport;
  final ApiRequests _requests;

  /// Runs on every sign-out, after the session is dropped: device
  /// caches of account data (offline papers) clear here, in the one
  /// logout funnel both sign-out paths share. Best effort.
  Future<void> Function()? onLogout;

  Future<void> loadServer() async {
    if (_transport.baseUrl.isEmpty) {
      final saved = await _transport.storage.read(AppConfig.serverKey) ?? '';
      if (AppConfig.isAllowedServer(saved)) _transport.baseUrl = saved.trim();
    }
  }

  Future<bool> restore() async {
    await loadServer();
    if (_transport.baseUrl.isEmpty) return false;
    try {
      return await _transport.refresh();
    } on ApiException {
      return false;
    } catch (error) {
      if (_transport.isTransport(error)) return false;
      rethrow;
    }
  }

  Future<void> useServer(String server) async {
    if (AppConfig.compiledApiUrl.isNotEmpty) return;
    if (!AppConfig.isAllowedServer(server)) throw ApiException(0);
    _transport.baseUrl = server.trim();
    await _transport.storage.write(AppConfig.serverKey, _transport.baseUrl);
  }

  Future<void> register(
    String server, {
    required String fullName,
    required String email,
    required String password,
    required String activationCode,
    String? locale,
  }) async {
    await useServer(server);
    final response = await _transport.httpClient
        .post(
          _transport.uri(ApiPaths.register),
          headers: const {'content-type': 'application/json'},
          body: jsonEncode({
            'fullName': fullName,
            'email': email,
            'password': password,
            'activationCode': activationCode,
            'locale': ?locale,
          }),
        )
        .timeout(_transport.requestTimeout);
    await _transport.takeSession(response, persist: false);
  }

  /// Whether the installation still has an administrator to create. Sign-up makes that account and
  /// nothing else, so this is the only thing the form has to ask the server.
  Future<bool> administratorAvailable(String server) async {
    await useServer(server);
    return (await _requests.getDto(ApiPaths.registrationOptions))
        .boolean('administratorAvailable');
  }

  Future<String?> login(
    String server,
    String email,
    String password, {
    bool rememberMe = true,
  }) async {
    await useServer(server);
    final response = await _transport.httpClient
        .post(
          _transport.uri(ApiPaths.login),
          headers: const {'content-type': 'application/json'},
          body: jsonEncode({
            'email': email,
            'password': password,
            'rememberMe': rememberMe,
          }),
        )
        .timeout(_transport.requestTimeout);
    if (response.statusCode == 200) {
      final body = PayloadDto.fromDynamic(
        jsonDecode(utf8.decode(response.bodyBytes)),
      );
      if (body.boolean('twoFactorRequired') == true) {
        return body.string('challengeToken');
      }
    }
    await _transport.takeSession(response, persist: rememberMe);
    return null;
  }

  Future<void> verifyTotp(
    String challengeToken,
    String code, {
    bool rememberMe = true,
  }) async {
    final response = await _transport.httpClient
        .post(
          _transport.uri(ApiPaths.loginTotp),
          headers: const {'content-type': 'application/json'},
          body: jsonEncode({
            'challengeToken': challengeToken,
            'code': code,
            'rememberMe': rememberMe,
          }),
        )
        .timeout(_transport.requestTimeout);
    await _transport.takeSession(response, persist: rememberMe);
  }

  Future<void> logout() async {
    final token = await _transport.readRefresh();
    if (token != null && _transport.baseUrl.isNotEmpty) {
      try {
        await _transport.httpClient
            .post(
              _transport.uri(ApiPaths.logout),
              headers: {
                AppConfig.csrfHeader: AppConfig.csrfValue,
                'cookie': '${AppConfig.refreshCookie}=$token',
              },
            )
            .timeout(_transport.requestTimeout);
      } catch (e) {
        debugPrint('best-effort failed: ');
      }
    }
    await _transport.clearSession();
    try {
      await onLogout?.call();
    } catch (e) {
      debugPrint('best-effort failed: ');
    }
  }

  Future<void> changePassword(String current, String next) async {
    final token = await _transport.readRefresh();
    final response = await _transport.httpClient
        .post(
          _transport.uri(ApiPaths.password),
          headers: {
            'content-type': 'application/json',
            'authorization': 'Bearer ${_transport.accessToken ?? ''}',
            AppConfig.csrfHeader: AppConfig.csrfValue,
            if (token != null) 'cookie': '${AppConfig.refreshCookie}=$token',
          },
          body: jsonEncode({'currentPassword': current, 'newPassword': next}),
        )
        .timeout(_transport.requestTimeout);
    await _transport.takeSession(response);
  }
}
