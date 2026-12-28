import 'package:flow_mobile/features/productivity/productivity_tools.dart';
import 'package:flow_mobile/features/productivity/reports_dtos.dart';
import 'package:flow_mobile/features/productivity/whatsapp_deliveries.dart';

/// The phone's productivity tools (#51 demo data, #55 paper from
/// email, #63 WhatsApp): every call the tools screens make, behind
/// typed answers. The server decides everything — who may manage
/// demo drafts, whether an emailed paper is accepted, whether
/// WhatsApp sending is configured — these only carry its answer.
abstract interface class ProductivityRepository {
  /// Whether automatic WhatsApp sending through the company's number
  /// is configured on the server.
  Future<bool> whatsAppConfigured();

  /// Sends through the company's number when configured; true when
  /// the server sent it, false when the caller should fall back to
  /// the manual wa.me link.
  /// [parameters] are the approved template's body values in order;
  /// empty when the template has none. The message is the manual
  /// link's text and never becomes a template value by itself.
  Future<bool> sendWhatsApp({
    required String phone,
    required String message,
    List<String> parameters = const [],
  });

  /// Recent deliveries as Meta reported them, recipients masked. The
  /// server refuses accounts that are not announcement senders; the
  /// screen then simply hides the card.
  Future<List<WhatsAppDelivery>> whatsAppDeliveries();

  /// Turns a raw email the signed-in person sent themselves into
  /// their draft paper; a replayed email creates nothing twice.
  Future<EmailPaperResult> createPaperFromEmail(String rawEmail);

  /// Mailbox poller health (#55). The server refuses accounts that are not
  /// integration administrators; the screen then simply hides the card.
  Future<ImapStatus> imapStatus();

  /// How many `[Demo]` drafts exist and whether the demo location
  /// is on. The server refuses accounts that may not manage them.
  Future<DemoDataResult> demoDataStatus();

  /// One demo-data action (`create`, `remove`, `tenant_on`,
  /// `tenant_off`); [knownDrafts] is the count on screen, which the
  /// answer's created/removed figures are read against.
  Future<DemoDataResult> demoDataAction(
    String action, {
    required int knownDrafts,
  });

  /// The setup checklist (`/setup-assistant`), same answer the web
  /// tools page renders. Any signed-in account may read it.
  Future<SetupAssistantView> setupAssistant();

  /// One report file's bytes. The server gates each report
  /// (`reports.download.summary`, `admin.audit` for the audit log)
  /// and refuses accounts without the grant.
  Future<List<int>> downloadReport(ReportKind kind, ReportFormat format);
}
