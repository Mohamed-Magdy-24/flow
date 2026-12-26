import 'package:flow_mobile/core/utils/json.dart';

/// The Portal: the person's own Tax Portal sign-in, sealed on the server,
/// and their company papers read through it. Nobody else reads through it.
abstract interface class PortalRepository {
  Future<PayloadDto> connections();
  Future<PayloadDto> connect({
    required String username,
    required String password,
    required String environment,
  });
  Future<void> disconnect(String id);
  Future<PayloadDto> papers(
    String id, {
    String? query,
    String? type,
    String? from,
    String? to,
  });
  Future<List<int>> paperPdf(String id, String uuid);

  /// Controls a portal paper from inside Flow through the owner's own sign-in:
  /// accept, or reject/cancel with the reason the portal records.
  Future<PayloadDto> act(
    String id,
    String uuid, {
    required String action,
    String? reason,
  });
}
