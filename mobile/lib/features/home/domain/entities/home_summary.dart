import 'package:flow_mobile/core/utils/json.dart';

/// What the home page shows: the account's counts, the dashboard numbers it may see and its recent documents.
///
/// A count is null when it was not loaded for this account (for example
/// the approval queue for a non-approver); the UI hides it instead of
/// printing an invented zero. Dashboard parsing lives in the home
/// presentation DTO, not here.
class HomeSummary {
  const HomeSummary({
    required this.awaiting,
    required this.review,
    required this.returned,
    required this.dashboard,
    required this.recent,
  });
  final int? awaiting, review, returned;
  final PayloadDto? dashboard;
  final List<PayloadDto> recent;
}
