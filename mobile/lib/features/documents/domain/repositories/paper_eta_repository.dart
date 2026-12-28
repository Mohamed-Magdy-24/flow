import 'package:flow_mobile/features/documents/domain/entities/paper_eta.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta_draft.dart';

/// The e-invoice on one paper (#34): read it, enter its receiver and
/// lines, then build, sign and send — the same endpoints the web screen
/// uses, so every capability, bridge and duplicate-submission rule is
/// the server's. Answers arrive typed; no payload crosses this line.
abstract interface class PaperEtaRepository {
  Future<PaperEta> read(String documentId);

  /// The rates the paper's factory configured, for the line picker.
  Future<List<EtaTaxCode>> taxCodes(String siteId);

  /// What was sent before, and what came back.
  Future<List<EtaAttempt>> attempts(String documentId);

  /// Saves the receiver and lines (`PUT /documents/:id/eta`).
  Future<void> save(String documentId, EtaInvoiceDraft draft);

  /// `generate`, `sign` or `submit`.
  Future<void> act(String documentId, String action);
}
