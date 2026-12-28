import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One field definition the document type gives the paper.
class DocumentFieldDefinitionDto {
  const DocumentFieldDefinitionDto({
    this.key,
    this.labelAr,
    this.labelEn,
    this.labelKey,
  });

  factory DocumentFieldDefinitionDto.fromPayload(PayloadDto field) =>
      DocumentFieldDefinitionDto(
        key: field.value('key'),
        labelAr: field.value('labelAr'),
        labelEn: field.value('labelEn'),
        labelKey: field.value('labelKey'),
      );

  final Object? key;
  final Object? labelAr;
  final Object? labelEn;
  final Object? labelKey;

  Map<String, Object?> toJson() => {
    'key': key,
    'labelAr': labelAr,
    'labelEn': labelEn,
    'labelKey': labelKey,
  };
}

/// One status the document type can reach.
class DocumentStatusOptionDto {
  const DocumentStatusOptionDto({
    this.code,
    this.nameAr,
    this.nameEn,
    this.kind,
    this.stepNo,
  });

  factory DocumentStatusOptionDto.fromPayload(PayloadDto status) =>
      DocumentStatusOptionDto(
        code: status.value('code'),
        nameAr: status.value('nameAr'),
        nameEn: status.value('nameEn'),
        kind: status.value('kind'),
        stepNo: status.value('stepNo'),
      );

  final Object? code;
  final Object? nameAr;
  final Object? nameEn;
  final Object? kind;

  /// As sent; null when the status is not a stage.
  final Object? stepNo;

  Map<String, Object?> toJson() => {
    'code': code,
    'nameAr': nameAr,
    'nameEn': nameEn,
    'kind': kind,
    'stepNo': stepNo,
  };
}

/// The server's own progress reading; every piece stays null when the
/// server left it out, so callers fall back exactly as before.
class DocumentProgressDto {
  const DocumentProgressDto({
    this.total,
    this.stage,
    this.percent,
    this.daysLeft,
    this.overdue = false,
  });

  factory DocumentProgressDto.fromPayload(PayloadDto progress) =>
      DocumentProgressDto(
        total: progress.integer('total'),
        stage: progress.integer('stage'),
        percent: progress.integer('percent'),
        daysLeft: progress.integer('daysLeft'),
        overdue: progress.boolean('overdue'),
      );

  final int? total;
  final int? stage;
  final int? percent;
  final int? daysLeft;
  final bool overdue;

  Map<String, Object?> toJson() => {
    'total': total,
    'stage': stage,
    'percent': percent,
    'daysLeft': daysLeft,
    'overdue': overdue,
  };
}

/// The quorum a stage needs and the votes already cast.
class DocumentQuorumDto {
  const DocumentQuorumDto({this.required, this.approved});

  factory DocumentQuorumDto.fromPayload(PayloadDto quorum) => DocumentQuorumDto(
    required: quorum.integer('required'),
    approved: quorum.integer('approved'),
  );

  final int? required;
  final int? approved;

  DocumentQuorumDto copyWith({int? approved}) => DocumentQuorumDto(
    required: required,
    approved: approved ?? this.approved,
  );

  Map<String, Object?> toJson() => {'required': required, 'approved': approved};
}

/// Forecast, waiting reason and stage access on the paper, as sent.
class DocumentOutlookDto {
  const DocumentOutlookDto({
    this.forecastAt,
    this.forecastSamples = 0,
    this.waitingReason,
    this.waitingReasonBy,
    this.stageView = false,
    this.stageEdit = false,
  });

  factory DocumentOutlookDto.fromDocument(PayloadDto doc) {
    final forecast = doc.dto('forecast');
    final waiting = doc.dto('waitingReason');
    final stageAccess = doc.dto('myStageAccess');
    return DocumentOutlookDto(
      forecastAt: forecast.string('estimatedAt'),
      forecastSamples: forecast.integer('samples') ?? 0,
      waitingReason: waiting.string('reason'),
      waitingReasonBy: waiting.string('byName'),
      stageView: stageAccess.boolean('view'),
      stageEdit: stageAccess.boolean('edit'),
    );
  }

  final String? forecastAt;
  final int forecastSamples;
  final String? waitingReason;
  final String? waitingReasonBy;
  final bool stageView;
  final bool stageEdit;
}
