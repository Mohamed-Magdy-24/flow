import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta.dart';

/// The data boundary for the paper e-invoice (#34): the server payload
/// is parsed into typed entities here, once. Presentation never sees it.
PaperEta paperEtaFromPayload(PayloadDto payload) {
  final paper = payload.childOrNull('paper');
  final receiver = payload.childOrNull('receiver');
  final document = payload.childOrNull('document');
  return PaperEta(
    profileConfigured: payload.boolean('profileConfigured'),
    siteId: paper?.string('siteId'),
    paperStatus: paper?.string('status'),
    receiver: receiver == null
        ? null
        : EtaReceiver(
            type: receiver.stringOr('receiverType', 'B'),
            id: receiver.stringOr('receiverId'),
            name: receiver.stringOr('receiverName'),
            governate: receiver.stringOr('governate'),
            regionCity: receiver.stringOr('regionCity'),
            street: receiver.stringOr('street'),
            buildingNumber: receiver.stringOr('buildingNumber'),
            postalCode: receiver.string('postalCode'),
            floor: receiver.string('floor'),
            room: receiver.string('room'),
            landmark: receiver.string('landmark'),
            additionalInformation: receiver.string('additionalInformation'),
            invoiceDate: receiver.stringOr('invoiceDate'),
            paymentTerms: receiver.string('paymentTerms'),
          ),
    lines: [
      for (final line in payload.list('lines'))
        EtaLine(
          description: line.stringOr('description'),
          itemType: line.stringOr('itemType', 'EGS'),
          itemCode: line.stringOr('itemCode'),
          unitType: line.stringOr('unitType'),
          quantity: line.stringOr('quantity'),
          unitPrice: line.stringOr('unitPrice'),
          discountRate: line.string('discountRate'),
          taxCode: line.stringOr('taxCode'),
          taxSubtype: line.stringOr('taxSubtype'),
          discountAmount: line.string('discountAmount'),
          fixedTaxAmount: line.string('fixedTaxAmount'),
          internalCode: line.string('internalCode'),
        ),
    ],
    documentStatus: document?.string('status'),
    environment: document?.string('environment'),
    etaUuid: document?.string('etaUuid'),
    signed: document?.boolean('signed') ?? false,
  );
}

EtaTaxCode etaTaxCodeFromPayload(PayloadDto row) => EtaTaxCode(
  code: row.stringOr('code'),
  subtype: row.stringOr('subtype'),
  rate: row.stringOr('rate'),
  active: row.boolean('active'),
);

EtaAttempt etaAttemptFromPayload(PayloadDto row) => EtaAttempt(
  outcome: row.stringOr('outcome'),
  httpStatus: row.stringOr('httpStatus'),
  etaUuid: row.string('etaUuid'),
  errorCode: row.string('errorCode'),
);
