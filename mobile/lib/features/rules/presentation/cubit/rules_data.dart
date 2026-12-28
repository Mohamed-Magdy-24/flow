import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';

/// What the rules screen shows: the catalog, the reference lists, the
/// change log, the list's filter, and the why/who answers asked so far.
class RulesData {
  const RulesData({
    required this.catalog,
    required this.reference,
    required this.history,
    required this.canWrite,
    this.filter = '',
    this.showGenerated = false,
    this.whyUserId = '',
    this.whyPaperId = '',
    this.whyAction = '',
    this.whyAnswer,
    this.whyBusy = false,
    this.whoUserId = '',
    this.whoAnswer,
    this.whoBusy = false,
    this.pendingGrantStepId,
  });

  final RuleCatalog catalog;
  final RuleReferenceData reference;
  final List<RuleHistoryEntry> history;
  final bool canWrite;
  final String filter;
  final bool showGenerated;
  final String whyUserId;
  final String whyPaperId;
  final String whyAction;
  final WhyAnswer? whyAnswer;
  final bool whyBusy;
  final String whoUserId;
  final PersonAccess? whoAnswer;
  final bool whoBusy;

  /// The stage grant still to open prefilled in the builder, set
  /// once on arrival from the cycle board and cleared as it opens.
  final String? pendingGrantStepId;

  /// Manual rules unless generated ones are shown, narrowed by the
  /// filter over action, code and note — the web list's own rule.
  List<AccessRule> get visibleRules {
    final all = showGenerated ? catalog.rules : catalog.manual;
    final needle = filter.trim().toLowerCase();
    if (needle.isEmpty) return all;
    return [
      for (final rule in all)
        if (rule.action.toLowerCase().contains(needle) ||
            rule.code.toLowerCase().contains(needle) ||
            rule.note.toLowerCase().contains(needle))
          rule,
    ];
  }

  RulesData copyWith({
    RuleCatalog? catalog,
    RuleReferenceData? reference,
    List<RuleHistoryEntry>? history,
    String? filter,
    bool? showGenerated,
    String? whyUserId,
    String? whyPaperId,
    String? whyAction,
    WhyAnswer? whyAnswer,
    bool? whyBusy,
    String? whoUserId,
    PersonAccess? whoAnswer,
    bool? whoBusy,
    bool clearPendingGrant = false,
  }) => RulesData(
    catalog: catalog ?? this.catalog,
    reference: reference ?? this.reference,
    history: history ?? this.history,
    canWrite: canWrite,
    filter: filter ?? this.filter,
    showGenerated: showGenerated ?? this.showGenerated,
    whyUserId: whyUserId ?? this.whyUserId,
    whyPaperId: whyPaperId ?? this.whyPaperId,
    whyAction: whyAction ?? this.whyAction,
    whyAnswer: whyAnswer ?? this.whyAnswer,
    whyBusy: whyBusy ?? this.whyBusy,
    whoUserId: whoUserId ?? this.whoUserId,
    whoAnswer: whoAnswer ?? this.whoAnswer,
    whoBusy: whoBusy ?? this.whoBusy,
    pendingGrantStepId: clearPendingGrant ? null : pendingGrantStepId,
  );
}
