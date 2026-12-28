import 'package:flow_mobile/features/documents/presentation/dtos/paper_extras_dto.dart';

/// Beside-the-paper extras (#40/#52/#53) and the reader's recurring
/// rules (#54), typed at the boundary: the cubit and panel never see
/// a raw payload or the API client.
abstract interface class PaperExtrasRepository {
  /// Follow state, amount in words and QR label facts for one paper.
  Future<PaperExtrasDto> extras(String documentId);

  /// The reader's own recurring-paper rules.
  Future<List<RecurringPaperDto>> recurringRules();

  Future<void> setFollowing(String documentId, {required bool following});

  Future<void> createRecurring(String documentId, {required String cadence});

  Future<void> setRuleActive(String ruleId, {required bool active});

  Future<void> deleteRule(String ruleId);
}
