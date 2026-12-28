/// The e-invoice on one paper (#34), typed at the data boundary: whether
/// the factory profile exists, the receiver and lines entered (on the web
/// or now on the phone), and the built document's state. Widgets and the
/// cubit read these fields; the server payload never reaches them.
class PaperEta {
  const PaperEta({
    required this.profileConfigured,
    required this.siteId,
    required this.paperStatus,
    required this.receiver,
    required this.lines,
    required this.documentStatus,
    required this.environment,
    required this.etaUuid,
    required this.signed,
  });

  final bool profileConfigured;

  /// The paper's factory, for reading that factory's tax codes.
  final String? siteId;

  /// The paper's own status: invoice data may only change while the
  /// paper is a draft or has been returned (the server re-checks).
  final String? paperStatus;
  final EtaReceiver? receiver;
  final List<EtaLine> lines;
  final String? documentStatus;
  final String? environment;
  final String? etaUuid;
  final bool signed;

  bool get hasData => receiver != null && lines.isNotEmpty;
  bool get canGenerate => profileConfigured && hasData;
  bool get canSign => documentStatus == 'generated';
  bool get canSubmit => documentStatus == 'signed';

  /// Entry is offered exactly where the server can accept it: a profile
  /// exists, the paper is still editable, and no signed document stands
  /// in the way. Who may save (the writer, or finance) is the server's
  /// call; a refusal is reported, never hidden.
  bool get canEditData =>
      profileConfigured &&
      (paperStatus == 'DRAFT' || paperStatus == 'RETURNED') &&
      (documentStatus == null || documentStatus == 'generated');
}

/// Who the paper invoices, as entered.
class EtaReceiver {
  const EtaReceiver({
    required this.type,
    required this.id,
    required this.name,
    required this.governate,
    required this.regionCity,
    required this.street,
    required this.buildingNumber,
    required this.postalCode,
    this.floor,
    this.room,
    this.landmark,
    this.additionalInformation,
    required this.invoiceDate,
    required this.paymentTerms,
  });

  /// `B` a business in Egypt, `P` a person, `F` a foreign buyer.
  final String type;
  final String id;
  final String name;
  final String governate;
  final String regionCity;
  final String street;
  final String buildingNumber;
  final String? postalCode;

  /// Address details the phone does not edit; carried through so saving
  /// from the phone never drops what the web screen entered.
  final String? floor;
  final String? room;
  final String? landmark;
  final String? additionalInformation;

  /// `YYYY-MM-DD`, as the server stores it.
  final String invoiceDate;
  final String? paymentTerms;
}

/// One invoice line, as entered. Money and quantity stay the exact
/// decimal strings the server validates; nothing is rounded here.
class EtaLine {
  const EtaLine({
    required this.description,
    required this.itemType,
    required this.itemCode,
    required this.unitType,
    required this.quantity,
    required this.unitPrice,
    required this.discountRate,
    required this.taxCode,
    required this.taxSubtype,
    this.discountAmount,
    this.fixedTaxAmount,
    this.internalCode,
  });

  final String description;

  /// `EGS` or `GS1`.
  final String itemType;
  final String itemCode;
  final String unitType;
  final String quantity;
  final String unitPrice;
  final String? discountRate;
  final String taxCode;
  final String taxSubtype;

  /// Line details the phone does not edit; carried through on save.
  final String? discountAmount;
  final String? fixedTaxAmount;
  final String? internalCode;

  /// The picker's value for this line's rate: code and subtype together.
  String get taxKey => '$taxCode|$taxSubtype';
}

/// One tax rate this factory configured; a line picks one, and the rate
/// itself comes from that configuration, never from the paper.
class EtaTaxCode {
  const EtaTaxCode({
    required this.code,
    required this.subtype,
    required this.rate,
    required this.active,
  });

  final String code;
  final String subtype;
  final String rate;
  final bool active;

  String get key => '$code|$subtype';
  String get label =>
      subtype.isEmpty ? '$code · $rate%' : '$code / $subtype · $rate%';
}

/// One past submission attempt, as the server recorded the Tax
/// Authority's answer.
class EtaAttempt {
  const EtaAttempt({
    required this.outcome,
    required this.httpStatus,
    required this.etaUuid,
    required this.errorCode,
  });

  final String outcome;
  final String httpStatus;
  final String? etaUuid;
  final String? errorCode;
}
