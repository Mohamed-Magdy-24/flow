import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';

class HomeSummaryDto {
  const HomeSummaryDto({
    required this.awaiting,
    required this.review,
    required this.returned,
    required this.dashboard,
    required this.recent,
  });

  factory HomeSummaryDto.fromJson(PayloadDto json) => HomeSummaryDto(
    awaiting: (json['awaiting'] as num?)?.toInt() ?? 0,
    review: (json['review'] as num?)?.toInt() ?? 0,
    returned: (json['returned'] as num?)?.toInt() ?? 0,
    dashboard: PayloadDto.fromDynamic(json['dashboard']),
    recent: json.list('recent'),
  );

  factory HomeSummaryDto.fromEntity(HomeSummary entity) => HomeSummaryDto(
    awaiting: entity.awaiting,
    review: entity.review,
    returned: entity.returned,
    dashboard: entity.dashboard,
    recent: entity.recent,
  );

  final int awaiting;
  final int review;
  final int returned;
  final PayloadDto? dashboard;
  final List<PayloadDto> recent;

  HomeSummary toEntity() => HomeSummary(
    awaiting: awaiting,
    review: review,
    returned: returned,
    dashboard: dashboard,
    recent: recent,
  );

  PayloadDto toJson() => PayloadDto({
    'awaiting': awaiting,
    'review': review,
    'returned': returned,
    'dashboard': dashboard,
    'recent': recent,
  });
}
