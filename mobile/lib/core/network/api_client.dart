import 'package:flutter/foundation.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/error/failure.dart';

part 'api_client_parts/token_store.dart';
part 'api_client_parts/auth.dart';
part 'api_client_parts/transport.dart';
part 'api_client_parts/public.dart';
part 'api_client_parts/realtime.dart';

class ApiClient {
  ApiClient({
    http.Client? client,
    TokenStore? storage,
    this.requestTimeout = const Duration(seconds: 20),
    this.transferTimeout = const Duration(seconds: 90),
    this.maxAttempts = 3,
    this.retryBaseDelay = const Duration(milliseconds: 300),
    Future<void> Function(Duration)? sleeper,
  }) : _http = client ?? http.Client(),
       _storage = storage ?? const SecureTokenStore(),
       _sleep = sleeper ?? ((duration) => Future<void>.delayed(duration));

  final http.Client _http;
  final TokenStore _storage;
  final Duration requestTimeout;
  final Duration transferTimeout;
  final int maxAttempts;
  final Duration retryBaseDelay;
  final Future<void> Function(Duration) _sleep;

  String? _access;
  String? _sessionRefresh;
  String baseUrl = AppConfig.compiledApiUrl;
  String? activeSite;

  bool _isTransport(Object error) =>
      error is TimeoutException || error is http.ClientException;

  Future<void> _backoff(int attempt) =>
      _sleep(retryBaseDelay * (1 << (attempt - 1)));

  Future<http.Response> _exchange(
    http.BaseRequest request,
    Duration timeout,
  ) async {
    Future<http.Response> run() async =>
        http.Response.fromStream(await _http.send(request));
    return run().timeout(timeout);
  }

  Uri _uri(String path) => Uri.parse(
    '${baseUrl.replaceAll(RegExp(r'/+$'), '')}'
    '${AppConfig.apiPrefix}$path',
  );

  PayloadDto? _decode(http.Response response) {
    try {
      final value = jsonDecode(utf8.decode(response.bodyBytes));
      return value is PayloadDto ? value : null;
    } catch (_) {
      return null;
    }
  }
}
