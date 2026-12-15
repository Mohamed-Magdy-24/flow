import 'package:flow_mobile/core/utils/json.dart';

/// The Portal: the person's own Tax Portal sign-in, sealed on the server,
/// and their company papers read through it. Nobody else reads through it.
abstract interface class PortalRepository {
  Future<JsonMap> connections();
  Future<JsonMap> connect({required String username, required String password, required String environment});
  Future<void> disconnect(String id);
  Future<JsonMap> papers(String id, {String? query, String? type, String? from, String? to});
  Future<List<int>> paperPdf(String id, String uuid);
}
