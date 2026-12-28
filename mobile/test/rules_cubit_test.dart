import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';
import 'package:flow_mobile/features/rules/domain/repositories/rules_repository.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rules_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_list_card.dart';

AccessRule rule(String id, RuleOrigin origin, String note) => AccessRule(
  id: id,
  code: 'code-$id',
  subject: const RuleSubject(kind: RuleSubjectKind.everyone),
  action: 'documents.approve',
  resource: const RuleResource(kind: RuleResourceKind.global),
  condition: const RuleCondition(),
  effect: RuleEffect.allow,
  hardDeny: false,
  priority: 0,
  expiresAt: null,
  origin: origin,
  note: note,
);

class _Repo implements RulesRepository {
  bool pending = false;
  int writes = 0;
  int catalogReads = 0;

  @override
  Future<RuleCatalog> catalog() async {
    catalogReads++;
    return RuleCatalog(
      rules: [
        rule('m1', RuleOrigin.manual, 'treasury papers'),
        rule('g1', RuleOrigin.generated, ''),
      ],
      actions: const [
        RuleActionOption(
          code: 'documents.approve',
          verb: 'approve',
          area: 'documents',
          description: '',
        ),
      ],
    );
  }

  @override
  Future<List<RuleHistoryEntry>> history() async => const [];

  @override
  Future<RuleReferenceData> referenceData() async => const RuleReferenceData();

  @override
  Future<WhyAnswer> why({
    required String userId,
    String paperId = '',
    String action = '',
  }) async => WhyAnswer(
    personName: 'Mona',
    paperLabel: '',
    rows: [
      WhyRow(
        action: action,
        allowed: true,
        reason: WhyReason.rule,
        decidedBy: 'code-m1',
        rules: const [],
        expired: const [],
      ),
    ],
  );

  @override
  Future<PersonAccess> whoFor(String userId) async =>
      const PersonAccess(personName: 'Mona', rows: []);

  @override
  Future<RuleWriteOutcome> create(RuleDraft draft) async {
    writes++;
    return RuleWriteOutcome(pending: pending);
  }

  @override
  Future<RuleWriteOutcome> update(String id, RuleDraft draft) async {
    writes++;
    return RuleWriteOutcome(pending: pending);
  }

  @override
  Future<RuleWriteOutcome> remove(String id) async {
    writes++;
    return RuleWriteOutcome(pending: pending);
  }
}

Future<RulesData> loaded(RulesCubit cubit) async {
  for (var i = 0; i < 200 && cubit.state is ResourceLoading; i++) {
    await Future<void>.delayed(const Duration(milliseconds: 1));
  }
  return (cubit.state as ResourceLoaded<RulesData>).data;
}

void main() {
  test('list hides generated rules until toggled, filter narrows', () async {
    final cubit = RulesCubit(_Repo(), NoticeCubit(), canWrite: true);
    var data = await loaded(cubit);
    expect(data.visibleRules.map((r) => r.id), ['m1']);
    cubit.toggleGenerated();
    data = await loaded(cubit);
    expect(data.visibleRules, hasLength(2));
    cubit.setFilter('treasury');
    data = await loaded(cubit);
    expect(data.visibleRules.map((r) => r.id), ['m1']);
    await cubit.close();
  });

  test('pending write says so and refreshes; applied says saved', () async {
    final repo = _Repo()..pending = true;
    final notice = NoticeCubit();
    final cubit = RulesCubit(repo, notice, canWrite: true);
    await loaded(cubit);
    final draft = RuleDraft.fresh('documents.approve')
        .withSubjectKind(RuleSubjectKind.everyone);
    expect(await cubit.save(draft), isTrue);
    expect(notice.state?.messageKey, 'pendingChanges.submitted');
    expect(repo.catalogReads, greaterThan(1));
    repo.pending = false;
    expect(await cubit.save(draft), isTrue);
    expect(notice.state?.messageKey, 'rules.saved');
    await cubit.close();
  });

  test('a reader cannot write through the cubit', () async {
    final repo = _Repo();
    final cubit = RulesCubit(repo, NoticeCubit(), canWrite: false);
    await loaded(cubit);
    final draft = RuleDraft.fresh('documents.approve')
        .withSubjectKind(RuleSubjectKind.everyone);
    expect(await cubit.save(draft), isFalse);
    expect(repo.writes, 0);
    await cubit.close();
  });

  test('why and who answers land in state', () async {
    final cubit = RulesCubit(_Repo(), NoticeCubit(), canWrite: false);
    await loaded(cubit);
    cubit.setWhyUser('u1');
    await cubit.askWhy();
    var data = await loaded(cubit);
    expect(data.whyAnswer?.rows.single.allowed, isTrue);
    await cubit.setWhoUser('u1');
    data = await loaded(cubit);
    expect(data.whoAnswer?.personName, 'Mona');
    await cubit.close();
  });

  testWidgets('list card offers edit only to writers on manual rules', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1.0;
    tester.view.physicalSize = const Size(800, 2400);
    addTearDown(tester.view.reset);
    RulesData data(bool canWrite) => RulesData(
      catalog: RuleCatalog(
        rules: [rule('m1', RuleOrigin.manual, '')],
        actions: const [],
      ),
      reference: const RuleReferenceData(),
      history: const [],
      canWrite: canWrite,
    );
    Widget card(bool canWrite) => MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(
          child: RulesListCard(
            strings: const Strings('en'),
            data: data(canWrite),
            onFilter: (_) {},
            onToggleGenerated: () {},
            onNew: () {},
            onEdit: (_) {},
          ),
        ),
      ),
    );
    await tester.pumpWidget(card(true));
    expect(find.text('Edit'), findsOneWidget);
    expect(find.text('New rule'), findsOneWidget);
    await tester.pumpWidget(card(false));
    expect(find.text('Edit'), findsNothing);
    expect(find.text('New rule'), findsNothing);
  });
}
