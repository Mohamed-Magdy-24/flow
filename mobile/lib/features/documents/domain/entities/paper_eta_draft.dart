import 'package:flow_mobile/features/documents/domain/entities/paper_eta.dart';

/// The receiver and lines as the entry form holds them, ready to send.
/// Trimming and the optional fields' nulls match the web screen exactly,
/// so the same entry saves the same invoice from either.
class EtaInvoiceDraft {
  const EtaInvoiceDraft({
    required this.receiver,
    required this.invoiceDate,
    required this.paymentTerms,
    required this.lines,
  });

  final EtaReceiver receiver;
  final String invoiceDate;
  final String paymentTerms;
  final List<EtaLine> lines;

  Map<String, Object?> toJson() => {
    'receiver': {
      'type': receiver.type,
      'id': receiver.id.trim(),
      'name': receiver.name.trim(),
      'address': {
        'country': 'EG',
        'governate': receiver.governate.trim(),
        'regionCity': receiver.regionCity.trim(),
        'street': receiver.street.trim(),
        'buildingNumber': receiver.buildingNumber.trim(),
        'postalCode': _orNull(receiver.postalCode),
        'floor': _orNull(receiver.floor),
        'room': _orNull(receiver.room),
        'landmark': _orNull(receiver.landmark),
        'additionalInformation': _orNull(receiver.additionalInformation),
      },
    },
    'invoiceDate': invoiceDate.trim(),
    'paymentTerms': _orNull(paymentTerms),
    'lines': [
      for (final line in lines)
        {
          'description': line.description.trim(),
          'itemType': line.itemType,
          'itemCode': line.itemCode.trim(),
          'unitType': line.unitType.trim(),
          'quantity': line.quantity.trim(),
          'unitPrice': line.unitPrice.trim(),
          'discountRate': _orNull(line.discountRate),
          'taxCode': line.taxCode,
          'taxSubtype': line.taxSubtype,
          'discountAmount': _orNull(line.discountAmount),
          'fixedTaxAmount': _orNull(line.fixedTaxAmount),
          'internalCode': _orNull(line.internalCode),
        },
    ],
  };

  static String? _orNull(String? value) {
    final trimmed = value?.trim() ?? '';
    return trimmed.isEmpty ? null : trimmed;
  }
}
