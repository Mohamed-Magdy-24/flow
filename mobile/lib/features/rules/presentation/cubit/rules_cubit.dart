import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/repositories/rules_repository.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rules_data.dart';

export 'package:flow_mobile/features/rules/presentation/cubit/rules_data.dart';

/// The rules builder. The catalog is the screen; the reference lists and
/// the change log load beside it, and a failure there is announced while
/// the catalog stays usable, as the web's separate queries behave.
/// Writes say honestly whether they applied or wait for a checker.
class RulesCubit extends ResourceCubit<RulesData> {
  RulesCubit(
    this._repo,
    this._notice, {
    required bool canWrite,
    String? grantStepId,
  }) : _canWrite = canWrite,
       super(() => _load(_repo, _notice, canWrite, grantStepId));

  final RulesRepository _repo;
  final NoticeCubit _notice;
  final bool _canWrite;
  bool _writing = false;

  RulesData? get _data => switch (state) {
    ResourceLoaded<RulesData>(:final data) => data,
    _ => null,
  };

  void _update(RulesData Function(RulesData data) change) {
    final data = _data;
    if (data == null || isClosed) return;
    emit(ResourceLoaded(change(data)));
  }

  static Future<RulesData> _load(
    RulesRepository repo,
    NoticeCubit notice,
    bool canWrite,
    String? grantStepId,
  ) async {
    final catalog = await repo.catalog();
    var reference = const RuleReferenceData();
    var history = const <RuleHistoryEntry>[];
    try {
      reference = await repo.referenceData();
    } catch (e) {
      if (!notice.isClosed) notice.fail(e);
    }
    try {
      history = await repo.history();
    } catch (e) {
      if (!notice.isClosed) notice.fail(e);
    }
    return RulesData(
      catalog: catalog,
      reference: reference,
      history: history,
      canWrite: canWrite,
      whyAction: catalog.actions.isEmpty ? '' : catalog.actions.first.code,
      // Writers only, as the web page gates its stepId prefill.
      pendingGrantStepId:
          canWrite && grantStepId != null && grantStepId.isNotEmpty
          ? grantStepId
          : null,
    );
  }

  /// The prefilled grant builder has opened; never open it twice.
  void consumeGrant() => _update((d) => d.copyWith(clearPendingGrant: true));

  void setFilter(String filter) => _update((d) => d.copyWith(filter: filter));

  void toggleGenerated() =>
      _update((d) => d.copyWith(showGenerated: !d.showGenerated));

  void setWhyUser(String userId) =>
      _update((d) => d.copyWith(whyUserId: userId));

  void setWhyPaper(String paperId) =>
      _update((d) => d.copyWith(whyPaperId: paperId));

  void setWhyAction(String action) =>
      _update((d) => d.copyWith(whyAction: action));

  Future<void> askWhy() async {
    final data = _data;
    if (data == null || data.whyUserId.isEmpty || data.whyBusy) return;
    _update((d) => d.copyWith(whyBusy: true));
    try {
      final answer = await _repo.why(
        userId: data.whyUserId,
        paperId: data.whyPaperId.trim(),
        action: data.whyAction,
      );
      _update((d) => d.copyWith(whyAnswer: answer, whyBusy: false));
    } catch (e) {
      _update((d) => d.copyWith(whyBusy: false));
      if (!_notice.isClosed) _notice.fail(e);
    }
  }

  Future<void> setWhoUser(String userId) async {
    _update((d) => d.copyWith(whoUserId: userId, whoBusy: userId.isNotEmpty));
    if (userId.isEmpty) return;
    try {
      final answer = await _repo.whoFor(userId);
      _update((d) => d.copyWith(whoAnswer: answer, whoBusy: false));
    } catch (e) {
      _update((d) => d.copyWith(whoBusy: false));
      if (!_notice.isClosed) _notice.fail(e);
    }
  }

  /// Saves a draft; true when the server answered, applied or pending.
  Future<bool> save(RuleDraft draft) => _write(
    () => draft.isNew
        ? _repo.create(draft)
        : _repo.update(draft.editingId!, draft),
    doneKey: 'rules.saved',
  );

  Future<bool> remove(AccessRule rule) =>
      _write(() => _repo.remove(rule.id), doneKey: 'rules.deleted');

  Future<bool> _write(
    Future<RuleWriteOutcome> Function() write, {
    required String doneKey,
  }) async {
    if (!_canWrite || _writing) return false;
    _writing = true;
    try {
      final outcome = await write();
      if (!_notice.isClosed) {
        _notice.show(outcome.pending ? 'pendingChanges.submitted' : doneKey);
      }
      await _refresh();
      return true;
    } catch (e) {
      if (!_notice.isClosed) _notice.fail(e);
      return false;
    } finally {
      _writing = false;
    }
  }

  Future<void> _refresh() async {
    try {
      final catalog = await _repo.catalog();
      final history = await _repo.history();
      _update((d) => d.copyWith(catalog: catalog, history: history));
    } catch (e) {
      if (!_notice.isClosed) _notice.fail(e);
    }
  }
}
