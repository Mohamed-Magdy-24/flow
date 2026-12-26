import 'package:flow_mobile/core/utils/json.dart';

/// What the phone can do with automations: read them. A workflow is created, edited and published
/// on the web, and a run is cancelled or replayed there; the phone is the record you carry.
abstract interface class AutomationRepository {
  /// Every workflow this account may see, with its state, version, trigger and last-day counts.
  Future<List<PayloadDto>> workflows();

  /// The runs, newest first. [status] and [workflowId] narrow the list the way the web's filters do.
  Future<List<PayloadDto>> runs({String? status, String? workflowId});

  /// One run with its workflow, the version it ran, the event that woke it and every step.
  Future<PayloadDto> run(String id);
}
