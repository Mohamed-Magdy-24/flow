import 'dart:convert';

import 'package:http/http.dart' as http;

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/network/api_transport.dart';

/// The signed-in session: the access token, the refresh cookie (persisted
/// only when the person asked to be remembered), and refreshing one from
/// the other.
class ApiSession {
  ApiSession(this._transport);

  final ApiTransport _transport;

  String? accessToken;
  String? sessionRefresh;

  /// Drops the session tokens, on sign-out.
  Future<void> clear() async {
    await _transport.storage.delete(AppConfig.refreshCookie);
    sessionRefresh = null;
    accessToken = null;
  }

  Future<void> take(http.Response response, {bool persist = true}) async {
    if (response.statusCode != 200 && response.statusCode != 201) {
      throw ApiException(response.statusCode, _transport.decode(response));
    }
    accessToken = PayloadDto.fromDynamic(
      jsonDecode(utf8.decode(response.bodyBytes)),
    ).string('accessToken');
    final cookie = RegExp('${AppConfig.refreshCookie}=([^;]+)')
        .firstMatch(response.headers[AppConfig.setCookieHeader] ?? '');
    if (cookie != null) {
      if (persist) {
        await _transport.storage.write(
          AppConfig.refreshCookie,
          cookie.group(1)!,
        );
      } else {
        await _transport.storage.delete(AppConfig.refreshCookie);
      }
      sessionRefresh = persist ? null : cookie.group(1);
    }
  }

  Future<String?> readRefresh() async =>
      sessionRefresh ?? await _transport.storage.read(AppConfig.refreshCookie);

  Future<bool> refresh() async {
    final token = await readRefresh();
    if (token == null) return false;
    final response = await _transport.httpClient
        .post(
          _transport.uri(ApiPaths.refresh),
          headers: {
            AppConfig.csrfHeader: AppConfig.csrfValue,
            'cookie': '${AppConfig.refreshCookie}=$token',
          },
        )
        .timeout(_transport.requestTimeout);
    if (response.statusCode != 200) {
      if (response.statusCode == 401 || response.statusCode == 403) {
        await _transport.storage.delete(AppConfig.refreshCookie);
        sessionRefresh = null;
      }
      if (response.statusCode == 429 || response.statusCode >= 500) {
        throw ApiException(response.statusCode, _transport.decode(response));
      }
      return false;
    }
    await take(response, persist: sessionRefresh == null);
    return true;
  }
}
