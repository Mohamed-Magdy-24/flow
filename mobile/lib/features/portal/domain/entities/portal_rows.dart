import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One Tax Portal connection the person holds, parsed once in the
/// repository from the connections answer.
final class PortalConnectionRow {
  const PortalConnectionRow({
    required this.id,
    required this.companyName,
    required this.username,
    required this.taxRegistrationNo,
  });

  factory PortalConnectionRow.fromPayload(PayloadDto payload) =>
      PortalConnectionRow(
        id: payload.stringOr('id'),
        companyName: payload.string('companyName'),
        username: payload.stringOr('username'),
        taxRegistrationNo: payload.stringOr('taxRegistrationNo'),
      );

  final String id;
  final String? companyName;
  final String username;
  final String taxRegistrationNo;
}

/// One company paper read through a portal connection.
final class PortalPaperRow {
  const PortalPaperRow({
    required this.uuid,
    required this.internalId,
    required this.type,
    required this.issueDate,
    required this.receiverName,
    required this.status,
    required this.totalAmount,
    required this.currency,
  });

  factory PortalPaperRow.fromPayload(PayloadDto payload) => PortalPaperRow(
    uuid: payload.stringOr('uuid'),
    internalId: payload.string('internalId'),
    type: payload.stringOr('type'),
    issueDate: payload.stringOr('issueDate'),
    receiverName: payload.stringOr('receiverName'),
    status: payload.stringOr('status'),
    totalAmount: payload.stringOr('totalAmount'),
    currency: payload.stringOr('currency'),
  );

  final String uuid;
  final String? internalId;
  final String type;
  final String issueDate;
  final String receiverName;
  final String status;
  final String totalAmount;
  final String currency;
}
