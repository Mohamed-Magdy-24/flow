import 'package:flow_mobile/core/utils/json.dart';

/// Administration: document types today; users, factories and access follow.
abstract interface class AdminRepository {
  Future<List<PayloadDto>> documentTypes();
  Future<void> createDocumentType(PayloadDto definition);
  Future<void> updateDocumentType(String id, PayloadDto definition);

  /// Uploads the printed form behind a type - a PDF, a scan, or a photo of the paper -
  /// and returns the field map the server detected or proposed by OCR, to confirm.
  Future<PayloadDto> uploadPdfTemplate(
    String id,
    String filename,
    List<int> bytes,
  );

  /// Every approval cycle with its board: the stages, what each one decides, whether it needs a
  /// signature, and the branch with its condition and where each side goes.
  Future<List<PayloadDto>> cycles();

  /// The connections this installation has, and the log of what crossed them.
  Future<List<PayloadDto>> integrations();
  Future<List<PayloadDto>> integrationCalls({
    String direction = '',
    String state = '',
  });
  Future<void> replayIntegrationCall(String id);

  /// Raw access pages: the server decides who appears. Options carry the departments, types and factories to offer.
  Future<PayloadDto> accessUsers();
  Future<PayloadDto> accessOptions();
  Future<void> saveAccess(String userId, PayloadDto access);
  Future<PayloadDto> capabilities(String userId);
  Future<void> saveCapabilities(String userId, List<PayloadDto> overrides);
  Future<void> setReadOnly(String userId, bool readOnly);

  Future<List<PayloadDto>> users({bool includeDisabled = false});
  Future<void> createUser(PayloadDto user);
  Future<void> setUserRoles(String userId, List<String> roleCodes);
  Future<void> setUserSites(String userId, List<String> siteIds);
  Future<void> setUserStatus(String userId, {required bool active});

  /// Returns the one-time temporary password.
  Future<String?> resetPassword(String userId);
  Future<void> endUserSessions(String userId);

  Future<List<PayloadDto>> sites();
  Future<void> createSite(PayloadDto site);
  Future<void> updateSite(String id, PayloadDto site);
}
