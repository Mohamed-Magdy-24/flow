import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/productivity/productivity_tools.dart';
import 'package:flow_mobile/features/productivity/reports_dtos.dart';
import 'package:flow_mobile/features/productivity/whatsapp_deliveries.dart';

class ProductivityRepositoryImpl implements ProductivityRepository {
  const ProductivityRepositoryImpl(this._api);

  final ApiClient _api;

  @override
  Future<bool> whatsAppConfigured() async =>
      (await _api.getDto(ApiPaths.whatsAppStatus)).value('configured') == true;

  @override
  Future<bool> sendWhatsApp({
    required String phone,
    required String message,
    List<String> parameters = const [],
  }) async =>
      (await _api.postDto(ApiPaths.whatsAppSend, {
        'phone': phone,
        'message': message,
        'parameters': parameters,
      })).value('sent') ==
      true;

  @override
  Future<List<WhatsAppDelivery>> whatsAppDeliveries() async =>
      WhatsAppDelivery.listFromDto(
        await _api.getDto(ApiPaths.whatsAppDeliveries),
      );

  @override
  Future<EmailPaperResult> createPaperFromEmail(String rawEmail) async =>
      EmailPaperResult.fromDto(
        await _api.postDto(ApiPaths.emailPaper, {'rawEmail': rawEmail}),
      );

  @override
  Future<ImapStatus> imapStatus() async =>
      ImapStatus.fromDto(await _api.getDto(ApiPaths.emailImapStatus));

  @override
  Future<DemoDataResult> demoDataStatus() async =>
      DemoDataResult.fromStatus(await _api.getDto(ApiPaths.demoData));

  @override
  Future<DemoDataResult> demoDataAction(
    String action, {
    required int knownDrafts,
  }) async => DemoDataResult.fromAction(
    await _api.postDto(ApiPaths.demoData, {'action': action}),
    knownDrafts: knownDrafts,
  );
  @override
  Future<SetupAssistantView> setupAssistant() async =>
      SetupAssistantView.fromDto(await _api.getDto(ApiPaths.setupAssistant));

  @override
  Future<List<int>> downloadReport(ReportKind kind, ReportFormat format) =>
      _api.download(kind.path(format));
}
