import 'package:flow_mobile/core/utils/json.dart';

/// The two figures a person checks before deciding something: what is left in a budget, and which
/// department the work is piling up in. Both are read on the phone and set on the web.
abstract interface class InsightRepository {
  /// Every budget line for [year]: department, document type, and the four money figures.
  Future<List<PayloadDto>> budgets(int year);

  /// The dashboard summary the home screen already reads, for its by-department rows.
  Future<PayloadDto> summary();
}
