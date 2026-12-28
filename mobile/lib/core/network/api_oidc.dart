import 'dart:convert';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/network/api_auth.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/network/api_transport.dart';

/// Single sign-on (OIDC, #58) from the phone. The provider sign-in
/// happens in the system browser; this app starts it, opens the
/// authorization URL, then claims the finished sign-in from Flow with
/// the binding secret only it holds. No deep link, no provider token
/// ever reaches the app. While the operator has not enabled a provider
/// the status answers disabled and the sign-in screen shows no button.
class ApiOidc {
  ApiOidc(this._transport, this._auth);

  final ApiTransport _transport;
  final ApiAuth _auth;

  Future<({bool enabled, String? label})> status(String server) async {
    if (server.trim().isNotEmpty) {
      await _auth.useServer(server);
    } else {
      await _auth.loadServer();
    }
    if (_transport.baseUrl.isEmpty) return (enabled: false, label: null);
    final response = await _transport.httpClient
        .get(_transport.uri(ApiPaths.oidcStatus))
        .timeout(_transport.requestTimeout);
    if (response.statusCode != 200) return (enabled: false, label: null);
    final body = _transport.decode(response);
    return (
      enabled: body?.boolean('enabled') ?? false,
      label: body?.string('label'),
    );
  }

  /// A challenge token when a second-factor code is still owed, else
  /// null (signed in). A refused or unfinished sign-in throws.
  Future<String?> signIn(
    String server, {
    required bool rememberMe,
    required Future<bool> Function(String authorizationUrl) openBrowser,
  }) async {
    await _auth.useServer(server);
    final started = await _start(rememberMe);
    final authorizationUrl = started.authorizationUrl;
    final bindingSecret = started.bindingSecret;
    final expiresIn = started.expiresIn;
    if (!await openBrowser(authorizationUrl)) throw ApiException(502);
    final deadline = DateTime.now().add(Duration(seconds: expiresIn));
    while (DateTime.now().isBefore(deadline)) {
      await Future<void>.delayed(const Duration(seconds: 2));
      final response = await _transport.httpClient
          .post(
            _transport.uri(ApiPaths.oidcClaim),
            headers: const {'content-type': 'application/json'},
            body: jsonEncode({'bindingSecret': bindingSecret}),
          )
          .timeout(_transport.requestTimeout);
      if (response.statusCode != 200) {
        throw ApiException(response.statusCode, _transport.decode(response));
      }
      final body = _transport.decode(response);
      switch (body?.string('status')) {
        case 'pending':
          continue;
        case 'failed':
          throw ApiException(401);
        case 'ready':
          if (body?.boolean('twoFactorRequired') ?? false) {
            return body?.string('challengeToken');
          }
          await _transport.takeSession(response, persist: rememberMe);
          return null;
        default:
          throw ApiException(502);
      }
    }
    throw ApiException(408);
  }

  /// Starts one sign-in and reads the answer as typed fields at this
  /// boundary; an answer missing its URL or binding secret is a server
  /// fault, never a half-open browser.
  Future<({String authorizationUrl, String bindingSecret, int expiresIn})>
  _start(bool rememberMe) async {
    final response = await _transport.httpClient
        .post(
          _transport.uri(ApiPaths.oidcStart),
          headers: const {'content-type': 'application/json'},
          body: jsonEncode({'client': 'mobile', 'rememberMe': rememberMe}),
        )
        .timeout(_transport.requestTimeout);
    if (response.statusCode != 200) {
      throw ApiException(response.statusCode, _transport.decode(response));
    }
    final body = _transport.decode(response);
    final authorizationUrl = body?.string('authorizationUrl');
    final bindingSecret = body?.string('bindingSecret');
    if (authorizationUrl == null || bindingSecret == null) {
      throw ApiException(502);
    }
    return (
      authorizationUrl: authorizationUrl,
      bindingSecret: bindingSecret,
      expiresIn: body?.integer('expiresIn') ?? 600,
    );
  }
}
