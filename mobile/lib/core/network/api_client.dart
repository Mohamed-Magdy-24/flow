import 'package:http/http.dart' as http;

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/network/api_auth.dart';
import 'package:flow_mobile/core/network/api_oidc.dart';
import 'package:flow_mobile/core/network/api_realtime.dart';
import 'package:flow_mobile/core/network/api_requests.dart';
import 'package:flow_mobile/core/network/api_transport.dart';
import 'package:flow_mobile/core/network/token_store.dart';

export 'token_store.dart';

/// The one HTTP client repositories talk to. It delegates to three
/// collaborators sharing one session: [ApiAuth] for signing in,
/// [ApiRequests] for the verbs, and [ApiRealtime] for the ping socket.
class ApiClient {
  ApiClient({
    http.Client? client,
    TokenStore? storage,
    Duration requestTimeout = const Duration(seconds: 20),
    Duration transferTimeout = const Duration(seconds: 90),
    int maxAttempts = 3,
    Duration retryBaseDelay = const Duration(milliseconds: 300),
    Future<void> Function(Duration)? sleeper,
  }) : _transport = ApiTransport(
         client: client,
         storage: storage,
         requestTimeout: requestTimeout,
         transferTimeout: transferTimeout,
         maxAttempts: maxAttempts,
         retryBaseDelay: retryBaseDelay,
         sleeper: sleeper,
       ) {
    _requests = ApiRequests(_transport);
    _auth = ApiAuth(_transport, _requests);
    _oidc = ApiOidc(_transport, _auth);
    _realtime = ApiRealtime(_transport, _requests);
  }

  final ApiTransport _transport;
  late final ApiRequests _requests;
  late final ApiAuth _auth;
  late final ApiOidc _oidc;
  late final ApiRealtime _realtime;

  String get baseUrl => _transport.baseUrl;
  set baseUrl(String value) => _transport.baseUrl = value;

  String? get activeSite => _transport.activeSite;
  set activeSite(String? value) => _transport.activeSite = value;

  Future<void> loadServer() => _auth.loadServer();
  Future<bool> restore() => _auth.restore();
  Future<void> useServer(String server) => _auth.useServer(server);

  Future<void> register(
    String server, {
    required String fullName,
    required String email,
    required String password,
    required String departmentId,
    required String jobTitle,
    String? locale,
  }) => _auth.register(
    server,
    fullName: fullName,
    email: email,
    password: password,
    departmentId: departmentId,
    jobTitle: jobTitle,
    locale: locale,
  );

  Future<List<PayloadDto>> registrationDepartments(String server) =>
      _auth.registrationDepartments(server);

  Future<String?> login(
    String server,
    String email,
    String password, {
    bool rememberMe = true,
  }) => _auth.login(server, email, password, rememberMe: rememberMe);

  Future<({bool enabled, String? label})> oidcStatus(String server) =>
      _oidc.status(server);

  Future<String?> oidcSignIn(
    String server, {
    required bool rememberMe,
    required Future<bool> Function(String authorizationUrl) openBrowser,
  }) => _oidc.signIn(server, rememberMe: rememberMe, openBrowser: openBrowser);

  Future<void> verifyTotp(
    String challengeToken,
    String code, {
    bool rememberMe = true,
  }) => _auth.verifyTotp(challengeToken, code, rememberMe: rememberMe);

  Future<void> logout() => _auth.logout();

  /// Sign-out hook for clearing device caches of account data.
  set onLogout(Future<void> Function()? hook) => _auth.onLogout = hook;

  Future<void> changePassword(String current, String next) =>
      _auth.changePassword(current, next);

  Future<PayloadDto> uploadDto(
    String path,
    String filename,
    List<int> bytes, {
    Map<String, String> fields = const {},
    bool retried = false,
  }) => _requests.uploadDto(
    path,
    filename,
    bytes,
    fields: fields,
    retried: retried,
  );

  Future<List<int>> download(
    String path, {
    bool retried = false,
    int attempt = 1,
  }) => _requests.download(path, retried: retried, attempt: attempt);

  Future<void> patch(String path, Object body) => _requests.patch(path, body);

  Future<void> delete(String path, {Object? body}) =>
      _requests.delete(path, body: body);

  /// A write whose answer matters: a privilege write held for a checker
  /// answers 202 with the pending outcome in the body.
  Future<PayloadDto> patchDto(String path, Object body) =>
      _requests.patchDto(path, body);

  Future<PayloadDto> deleteDto(String path) => _requests.deleteDto(path);

  Future<PayloadDto> getDto(String path) => _requests.getDto(path);

  Future<List<PayloadDto>> getListDto(String path) =>
      _requests.getListDto(path);

  Future<void> post(String path, Object body, {String? idempotencyKey}) =>
      _requests.post(path, body, idempotencyKey: idempotencyKey);

  Future<void> put(String path, Object body) => _requests.put(path, body);

  /// A write whose answer matters: a privilege write held for a checker
  /// answers 202 with the pending outcome in the body.
  Future<PayloadDto> putDto(String path, Object body) =>
      _requests.putDto(path, body);

  Future<PayloadDto> postDto(
    String path,
    Object body, {
    String? idempotencyKey,
  }) => _requests.postDto(path, body, idempotencyKey: idempotencyKey);

  Stream<void> realtimePings() => _realtime.realtimePings();
}
