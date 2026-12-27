import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';

/// The document statuses the list filter offers, in the web's order.
const shellDocumentStatuses = [
  'DRAFT',
  'IN_REVIEW',
  'RETURNED',
  'RETURNED_TO_ADMIN',
  'AT_PURCHASING',
  'APPROVED',
  'PAID',
  'CANCELLED',
];

/// How the document list can be sorted; carries its translation key.
enum ShellDocumentSort {
  updated('documents.sortUpdated'),
  waiting('documents.sortWaiting');

  const ShellDocumentSort(this.labelKey);
  final String labelKey;
}

/// One document row of a shell list, display-ready. Null from
/// [ShellDocumentDto.fromPayload] when the row has no id to open or no
/// status to badge; such a row is left out instead of crashing the list.
class ShellDocumentDto {
  const ShellDocumentDto({
    required this.id,
    required this.number,
    required this.summary,
    required this.status,
    required this.statusLabel,
    required this.amountLabel,
    required this.step,
    required this.totalSteps,
  });

  static ShellDocumentDto? fromPayload(PayloadDto document, Strings t) {
    final id = document.string('id');
    final status = document.string('status');
    if (id == null || id.isEmpty || status == null || status.isEmpty) {
      return null;
    }
    final amount = document.value('amount');
    return ShellDocumentDto(
      id: id,
      number: '${document.value('number') ?? ''}',
      summary: '${document.value('summary')}',
      status: status,
      statusLabel: t(status),
      amountLabel: amount == null
          ? null
          : Strings.ltr(
              formatMoney(amount, '${document.value('currency') ?? ''}'),
            ),
      step: document.number('currentStep'),
      totalSteps: _totalSteps(document),
    );
  }

  final String id;
  final String number;
  final String summary;
  final String status;
  final String statusLabel;
  final String? amountLabel;
  final num? step;
  final num? totalSteps;

  bool get showStageStrip => totalSteps != null && totalSteps! > 0;
  bool get showAmountRow => amountLabel != null || step != null;
  String? get stepLabel => step != null && totalSteps != null
      ? Strings.ltr('$step/$totalSteps')
      : null;

  static num? _totalSteps(PayloadDto document) {
    final steps = document.value('workflowSteps');
    if (steps is List) return steps.length;
    return document.number('stepTotal');
  }
}

/// One conversation row of the messages list.
class ShellConversationDto {
  const ShellConversationDto({
    required this.id,
    required this.peerName,
    required this.conversation,
  });

  static ShellConversationDto? fromPayload(PayloadDto row) {
    final id = row.string('id');
    if (id == null || id.isEmpty) return null;
    return ShellConversationDto(
      id: id,
      peerName: '${row.value('peer_name')}',
      conversation: ConversationDto.fromJson(row),
    );
  }

  final String id;
  final String peerName;
  final ConversationDto conversation;
}

/// One document type the filter picker offers.
class ShellDocumentTypeDto {
  const ShellDocumentTypeDto({
    required this.code,
    required this.nameAr,
    required this.nameEn,
    this.minAttachments,
    this.formSchema,
  });

  factory ShellDocumentTypeDto.fromPayload(PayloadDto type) =>
      ShellDocumentTypeDto(
        code: '${type.value('code')}',
        nameAr: type.value('nameAr'),
        nameEn: type.value('nameEn'),
        minAttachments: type.value('minAttachments'),
        formSchema: type.value('formSchema'),
      );

  static List<ShellDocumentTypeDto> listFrom(List<PayloadDto> types) => [
    for (final type in types) ShellDocumentTypeDto.fromPayload(type),
  ];

  final String code;
  final Object? nameAr;
  final Object? nameEn;

  /// Carried through for the new-document form: dropping the schema
  /// here left that form with no fields and no amount requirement.
  final Object? minAttachments;
  final Object? formSchema;

  String label(Strings t) =>
      '${t.isAr ? nameAr ?? nameEn : nameEn ?? nameAr ?? code}';

  /// The shape the new-document route still takes.
  PayloadDto toPayload() => PayloadDto({
    'code': code,
    'nameAr': nameAr,
    'nameEn': nameEn,
    'minAttachments': minAttachments,
    'formSchema': formSchema,
  });
}

/// One colleague the creator/handler pickers offer.
class ShellPersonDto {
  const ShellPersonDto({required this.id, required this.fullName});

  factory ShellPersonDto.fromPayload(PayloadDto person) => ShellPersonDto(
    id: '${person.value('id')}',
    fullName: '${person.value('fullName')}',
  );

  final String id;
  final String fullName;

  static List<ShellPersonDto> listFrom(List<PayloadDto> people) => [
    for (final person in people) ShellPersonDto.fromPayload(person),
  ];
}
