import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';

/// One person currently holding the paper.
class DocumentHolderDto {
  const DocumentHolderDto({this.name, this.onBehalfOfName});

  factory DocumentHolderDto.fromPayload(PayloadDto holder) => DocumentHolderDto(
    name: _text(holder, 'name'),
    onBehalfOfName: _text(holder, 'onBehalfOfName'),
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

  static String? _text(PayloadDto payload, String key) {
    final value = payload.string(key);
    return (value == null || value.isEmpty) ? null : value;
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
  });

  factory DocumentHeaderDto.fromDocument(PayloadDto doc) {
    final where = doc.dto('where');
    final workflowSteps = doc.list('workflowSteps');
    return DocumentHeaderDto(
      number: _text(doc, 'number'),
      status: _text(doc, 'status'),
      summary: _text(doc, 'summary'),
      currentStep: doc.integer('currentStep'),
      totalSteps: workflowSteps.isEmpty ? null : workflowSteps.length,
      whereStep: where.hasValue('step') ? where.integer('step') : null,
      holders: where
          .list('holders')
          .map(DocumentHolderDto.fromPayload)
          .toList(),
      attachmentSlots: doc
          .list('attachmentSlots')
          .map(DocumentAttachmentSlotDto.fromPayload)
          .toList(),
      amount: doc.value('amount'),
      currency: '${doc.value('currency') ?? ''}',
      creatorName: doc.value('creatorName'),
      version: doc.value('version'),
      documentId: doc.value('id'),
      rawNumber: doc.value('number'),
      signatureOnFile: doc.boolean('signatureOnFile'),
      signatureRequired: doc.boolean('signatureRequired'),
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

  static String? _text(PayloadDto payload, String key) {
    final value = payload.string(key);
    return (value == null || value.isEmpty) ? null : value;
  }
}

/// The paper original's custody record, when tracking is held.
class PaperCustodyDto {
  const PaperCustodyDto({this.holder, this.location});

  factory PaperCustodyDto.fromPayload(PayloadDto? paper) => PaperCustodyDto(
    holder: paper == null ? null : _text(paper, 'holder'),
    location: paper == null ? null : _text(paper, 'location'),
  );

  final String? holder;
  final String? location;

  bool get isEmpty => holder == null && location == null;

  static String? _text(PayloadDto payload, String key) {
    final value = payload.string(key);
    return (value == null || value.isEmpty) ? null : value;
  }
}
