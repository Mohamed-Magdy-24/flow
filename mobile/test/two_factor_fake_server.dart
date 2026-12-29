import 'dart:convert';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'support/fake_server.dart';

const twoFactorSecret = 'JBSWY3DPEHPK3PXP';

/// A server that answers the second-factor routes, [enabled] or not, and
/// records every call with the body it carried.
Future<(ApiClient, List<String>)> twoFactorClient({
  bool enabled = false,
  bool reachable = true,
}) async {
  final calls = <String>[];
  final mock = MockClient((req) async {
    final path = req.url.path.replaceFirst('/api/v1', '');
    calls.add('${req.method} $path');
    if (req.body.isNotEmpty) calls.add('BODY ${req.body}');
    if (path == '/auth/login') {
      return http.Response(
        jsonEncode({'accessToken': 't', 'expiresIn': 900}),
        200,
        headers: {'set-cookie': 'flow_rt=r1; Path=/'},
      );
    }
    if (path == '/me/totp' && req.method == 'GET') {
      if (!reachable) return http.Response('{}', 404);
      return http.Response(
        jsonEncode({
          'enabled': enabled,
          'enabledAt': enabled ? '2026-12-20T09:00:00Z' : null,
          'recoveryCodesLeft': enabled ? 7 : 0,
          'enrollmentPending': false,
        }),
        200,
      );
    }
    if (path == '/me/totp/enroll') {
      return http.Response(
        jsonEncode({
          'secret': twoFactorSecret,
          'otpauthUri': 'otpauth://totp/Flow:me?secret=$twoFactorSecret',
          'qrModules': ['1010', '0101'],
          'expiresInSeconds': 600,
        }),
        200,
      );
    }
    if (path == '/me/totp/confirm') {
      return http.Response(
        jsonEncode({
          'recoveryCodes': ['aaaa-bbbb', 'cccc-dddd'],
        }),
        200,
      );
    }
    if (path == '/me/totp/recovery-codes') {
      return http.Response(
        jsonEncode({
          'recoveryCodes': ['eeee-ffff'],
        }),
        200,
      );
    }
    if (path == '/me/totp/disable') return http.Response('', 204);
    return http.Response('{}', 404);
  });
  final api = ApiClient(client: mock, storage: MemoryStore());
  api.baseUrl = 'https://flow.test';
  await api.login('https://flow.test', 'a@b.c', 'x');
  return (api, calls);
}

