import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/documents/data/dtos/paper_eta_dto.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta_draft.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_eta_repository.dart';

class PaperEtaRepositoryImpl implements PaperEtaRepository {
  const PaperEtaRepositoryImpl(this._api);

  final ApiClient _api;

  @override
  Future<PaperEta> read(String documentId) async =>
      paperEtaFromPayload(await _api.getDto('/documents/$documentId/eta'));

  @override
  Future<List<EtaTaxCode>> taxCodes(String siteId) async => [
    for (final row in await _api.getListDto('/eta/tax-codes?siteId=$siteId'))
      etaTaxCodeFromPayload(row),
  ];

  @override
  Future<List<EtaAttempt>> attempts(String documentId) async => [
    for (final row in await _api.getListDto(
      '/documents/$documentId/eta/attempts',
    ))
      etaAttemptFromPayload(row),
  ];

  @override
  Future<void> save(String documentId, EtaInvoiceDraft draft) =>
      _api.put('/documents/$documentId/eta', draft.toJson());

  @override
  Future<void> act(String documentId, String action) async {
    await _api.postDto('/documents/$documentId/eta/$action', const {});
  }
}
