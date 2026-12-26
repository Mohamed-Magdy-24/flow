import 'package:flow_mobile/core/utils/json.dart';

/// Administration: document types today; users, factories and access follow.
abstract interface class AdminRepository {
  Future<List<JsonMap>> documentTypes();
  Future<void> createDocumentType(JsonMap definition);
  Future<void> updateDocumentType(String id, JsonMap definition);

  /// Uploads the printed form behind a type - a PDF, a scan, or a photo of the paper -
  /// and returns the field map the server detected or proposed by OCR, to confirm.
  Future<JsonMap> uploadPdfTemplate(
    String id,
    String filename,
    List<int> bytes,
  );

  /// Every approval cycle with its board: the stages, what each one decides, whether it needs a
  /// signature, and the branch with its condition and where each side goes.
  Future<List<JsonMap>> cycles();

  /// The connections this installation has, and the log of what crossed them.
  Future<List<JsonMap>> integrations();
  Future<List<JsonMap>> integrationCalls({
    String direction = '',
    String state = '',
  });
  Future<void> replayIntegrationCall(String id);

  /// Raw access pages: the server decides who appears. Options carry the departments, types and factories to offer.
  Future<JsonMap> accessUsers();
  Future<JsonMap> accessOptions();
  Future<void> saveAccess(String userId, JsonMap access);
  Future<JsonMap> capabilities(String userId);
  Future<void> saveCapabilities(String userId, List<JsonMap> overrides);
  Future<void> setReadOnly(String userId, bool readOnly);

  Future<List<JsonMap>> users({bool includeDisabled = false});
  Future<void> createUser(JsonMap user);
  Future<void> setUserRoles(String userId, List<String> roleCodes);
  Future<void> setUserSites(String userId, List<String> siteIds);
  Future<void> setUserStatus(String userId, {required bool active});

  /// Returns the one-time temporary password.
  Future<String?> resetPassword(String userId);
  Future<void> endUserSessions(String userId);

  Future<List<JsonMap>> sites();
  Future<void> createSite(JsonMap site);
  Future<void> updateSite(String id, JsonMap site);
}
