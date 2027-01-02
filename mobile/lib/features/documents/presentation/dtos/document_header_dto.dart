import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';

/// One person currently holding the paper.
class DocumentHolderDto {
  const DocumentHolderDto({this.name, this.onBehalfOfName});

  factory DocumentHolderDto.fromPayload(PayloadDto holder) => DocumentHolderDto(
    name: holder.text('name'),
    onBehalfOfName: holder.text('onBehalfOfName'),
  );

  final String? name;
  final String? onBehalfOfName;

  /// "Name", or "Name (on behalf of Other)"; empty when unnamed.
  String label(Strings t) {
    final holder = name;
    if (holder == null) return '';
    final onBehalf = onBehalfOfName;
    return onBehalf == null
        ? Strings.iso(holder)
        : '${Strings.iso(holder)} (${t('onBehalf')} ${Strings.iso(onBehalf)})';
  }
}

/// The document page's header facts, parsed once from the payload.
///
/// A field the server left out stays null and its piece of the page
/// is hidden or empty; nothing here invents a status, a number or a
/// stage the server did not send.
class DocumentHeaderDto {
  const DocumentHeaderDto({
    this.number,
    this.status,
    this.summary,
    this.currentStep,
    this.totalSteps,
    this.whereStep,
    this.holders = const [],
    this.attachmentSlots = const [],
    this.amount,
    this.currency = '',
    this.creatorName,
    this.version,
    this.documentId,
    this.rawNumber,
    this.signatureOnFile = false,
    this.signatureRequired = false,
    this.custody = false,
    this.custodyHolderName,
  });

  factory DocumentHeaderDto.fromDocument(DocumentRecordDto doc) {
    return DocumentHeaderDto(
      number: _textValue(doc.number),
      status: _textValue(doc.status),
      summary: _textValue(doc.summary),
      currentStep: doc.currentStep,
      totalSteps: doc.workflowStepCount == 0 ? null : doc.workflowStepCount,
      whereStep: doc.whereStep,
      holders: doc.whereHolders,
      attachmentSlots: doc.attachmentSlots,
      amount: doc.amount,
      currency: '${doc.currency ?? ''}',
      creatorName: doc.creatorName,
      version: doc.version,
      documentId: doc.id,
      rawNumber: doc.number,
      signatureOnFile: doc.signatureOnFile,
      signatureRequired: doc.signatureRequired,
      custody: doc.custody,
      custodyHolderName: doc.custodyHolderName,
    );
  }

  final String? number;
  final String? status;
  final String? summary;
  final int? currentStep;
  final int? totalSteps;

  /// The stage the paper sits at, when the server reported a place.
  final int? whereStep;
  final List<DocumentHolderDto> holders;
  final List<DocumentAttachmentSlotDto> attachmentSlots;

  /// The raw amount and its currency, formatted by [amountLabel].
  final Object? amount;
  final String currency;

  /// As sent, so a missing creator prints exactly as it did before.
  final Object? creatorName;

  /// The paper version actions are taken against, as sent.
  final Object? version;
  final Object? documentId;
  final Object? rawNumber;
  final bool signatureOnFile;
  final bool signatureRequired;

  /// His 17.7: what pays for the paper, and whose custody it is on.
  final bool custody;
  final String? custodyHolderName;

  /// Grouped the same way the budget screen groups it: one paper must
  /// not read as two numbers.
  String get amountLabel => Strings.ltr(formatMoney(amount, currency));

  String get creatorLabel => Strings.iso('$creatorName');

  /// The name downloads are saved under: the number, else the id.
  String get downloadName => '${rawNumber ?? documentId}';

  /// The number as printed in the actions card downloads.
  String get numberLabel => '$rawNumber';

  bool get hasWhere => whereStep != null || holders.isNotEmpty;

  /// The holders as one line, unnamed holders left out.
  String holdersLabel(Strings t) => holders
      .map((holder) => holder.label(t))
      .where((label) => label.isNotEmpty)
      .join(t.isAr ? '، ' : ', ');

  static String? _textValue(Object? raw) {
    final value = raw?.toString();
    return (value == null || value.isEmpty) ? null : value;
  }
}

/// The paper original's custody record, when tracking is held.
class PaperCustodyDto {
  const PaperCustodyDto({this.holder, this.location});

  factory PaperCustodyDto.fromPayload(PayloadDto paper) => PaperCustodyDto(
    holder: paper.text('holder'),
    location: paper.text('location'),
  );

  final String? holder;
  final String? location;

  bool get isEmpty => holder == null && location == null;
}
