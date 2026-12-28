import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/network/api_session.dart';
import 'package:flow_mobile/core/network/token_store.dart';

/// The session and the wire: tokens, refresh, retries, and one request
/// cycle. [ApiAuth], [ApiRequests] and [ApiRealtime] share one transport,
/// so they share one session.
class ApiTransport {
  ApiTransport({
    http.Client? client,
    TokenStore? storage,
    this.requestTimeout = const Duration(seconds: 20),
    this.transferTimeout = const Duration(seconds: 90),
    this.maxAttempts = 3,
    this.retryBaseDelay = const Duration(milliseconds: 300),
    Future<void> Function(Duration)? sleeper,
  }) : httpClient = client ?? http.Client(),
       storage = storage ?? const SecureTokenStore(),
       sleep = sleeper ?? ((duration) => Future<void>.delayed(duration));

  final http.Client httpClient;
  final TokenStore storage;
  final Duration requestTimeout;
  final Duration transferTimeout;
  final int maxAttempts;
  final Duration retryBaseDelay;
  final Future<void> Function(Duration) sleep;

  late final ApiSession session = ApiSession(this);

  String? get accessToken => session.accessToken;
  set accessToken(String? value) => session.accessToken = value;
  String baseUrl = AppConfig.compiledApiUrl;
  String? activeSite;

  bool isTransport(Object error) =>
      error is TimeoutException || error is http.ClientException;

  Future<void> backoff(int attempt) =>
      sleep(retryBaseDelay * (1 << (attempt - 1)));

  Future<http.Response> exchange(
    http.BaseRequest request,
    Duration timeout,
  ) async {
    Future<http.Response> run() async =>
        http.Response.fromStream(await httpClient.send(request));
    return run().timeout(timeout);
  }

  Uri uri(String path) => Uri.parse(
    '${baseUrl.replaceAll(RegExp(r'/+$'), '')}'
    '${AppConfig.apiPrefix}$path',
  );

  /// A response body as a DTO: a refusal's error code and field reasons
  /// reach [Failure] instead of being dropped on the floor, and the
  /// unauthenticated sign-in calls read their answers through the same
  /// one decoder. Null when the body is not a JSON object.
  PayloadDto? decode(http.Response response) {
    try {
      final value = jsonDecode(utf8.decode(response.bodyBytes));
      return value is Map ? PayloadDto.fromDynamic(value) : null;
    } catch (_) {
      return null;
    }
  }

  Future<void> clearSession() => session.clear();
  Future<void> takeSession(http.Response response, {bool persist = true}) =>
      session.take(response, persist: persist);
  Future<String?> readRefresh() => session.readRefresh();
  Future<bool> refresh() => session.refresh();

  Future<Object?> send(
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
        response = await sendOnce(
          method,
          path,
          body: body,
          idempotencyKey: idempotencyKey,
        );
      } catch (error) {
        if (repeatable && isTransport(error) && attempt < maxAttempts) {
          await backoff(attempt);
          continue;
        }
        rethrow;
      }
      if (response.statusCode == 401 && !refreshed && await refresh()) {
        refreshed = true;
        attempt = 0;
        continue;
      }
      if (response.statusCode >= 400) {
        throw ApiException(response.statusCode, decode(response));
      }
      return response.bodyBytes.isEmpty
          ? null
          : jsonDecode(utf8.decode(response.bodyBytes));
    }
  }

  Future<http.Response> sendOnce(
    String method,
    String path, {
    Object? body,
    String? idempotencyKey,
  }) async {
    final request = http.Request(method, uri(path));
    if (accessToken != null) {
      request.headers[AppConfig.authorizationHeader] = 'Bearer $accessToken';
    }
    if (idempotencyKey != null) {
      request.headers[AppConfig.idempotencyKeyHeader] = idempotencyKey;
    }
    if (activeSite != null && AppConfig.activeSitePaths.any(path.startsWith)) {
      request.headers[AppConfig.activeSiteHeader] = activeSite!;
    }
    if (AppConfig.carriesSessionCookie(path)) {
      final token = await readRefresh();
      if (token != null) {
        request.headers[AppConfig.cookieHeader] =
            '${AppConfig.refreshCookie}=$token';
        request.headers[AppConfig.csrfHeader] = AppConfig.csrfValue;
      }
    }
    if (body != null) {
      request.headers[AppConfig.contentTypeHeader] = 'application/json';
      request.body = jsonEncode(body);
    }
    return exchange(request, requestTimeout);
  }
}
