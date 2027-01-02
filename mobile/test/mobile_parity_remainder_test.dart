import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_mention_combobox_dto.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rules_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/views/rules_body.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rule_draft_sheet.dart';
import 'package:flow_mobile/features/settings/domain/guide_entries.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_held_by_line.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';

import 'mobile_parity_fakes.dart';

PaperChatMentionComboboxDto _at(List<MentionPersonDto> people, String draft) =>
    PaperChatMentionComboboxDto.fromChat(
      people: people,
      mentions: const [],
      myId: 'me1',
      maxMentions: paperChatMaxMentions,
      draft: draft,
      cursor: draft.length,
      activeIndex: 0,
      dismissedTokenStart: -1,
      dismissedQuery: '',
    );

void main() {
  test('mention picker folds, ranks prefix first, caps at eight', () {
    const people = [
      MentionPersonDto(id: 'a', fullName: 'Samir Ahmed'),
      MentionPersonDto(id: 'b', fullName: 'أحمد سامي'),
      MentionPersonDto(id: 'c', fullName: 'Ahmed Zaki'),
      MentionPersonDto(id: 'd', fullName: 'فاطمة الزهراء'),
    ];
    final ar = _at(people, '@احمد');
    expect(ar.options.map((o) => o.person.id), ['b']);
    final en = _at(people, '@ahmed');
    expect(en.options.map((o) => o.person.id), ['c', 'a']);
    final teh = _at(people, '@فاطمه');
    expect(teh.options.map((o) => o.person.id), ['d']);
    final many = _at([
      for (var i = 0; i < 12; i++)
        MentionPersonDto(id: '$i', fullName: 'Person $i'),
    ], '@');
    expect(many.options, hasLength(8));
  });

  test('stage grant draft mirrors the web stepId prefill', () {
    final draft = RuleDraft.stageGrant('step-9');
    expect(draft.subject.kind, RuleSubjectKind.person);
    expect(draft.action, 'documents.approve');
    expect(draft.resource.kind, RuleResourceKind.step);
    expect(draft.resource.stepId, 'step-9');
    expect(draft.effect, RuleEffect.allow);
    expect(draft.isComplete, isFalse);
    expect(draft.withSubjectId(userId: 'u1').isComplete, isTrue);
    final node = parityNode({
      'stepId': 'step-9',
      'roleCode': null,
      'personNames': ['Mona'],
    });
    expect(node.grantStepId, 'step-9');
    expect(node.grantPersonNames, ['Mona']);
  });

  test('every guide topic opens somewhere, desk topics by desk route', () {
    expect(guideCatalogue.every((e) => e.target != null), isTrue);
    const desk = {
      'approvals': 'deskApprovals',
      'allDocuments': 'deskAll',
      'messages': 'deskMessages',
      'notifications': 'deskNotifications',
      'documents': 'deskMine',
      'newDocument': 'newDocument',
      'resilience': 'newDocument',
    };
    desk.forEach(
      (id, target) => expect(guideEntryById(id)!.target, target, reason: id),
    );
  });

  test('shell cubit lands on the desk list it was addressed with', () async {
    final shell = ParityShellRepo();
    final cubit = ShellCubit(
      shell,
      ParityProfileRepo(),
      initialView: ShellView.approvals,
    );
    expect(cubit.state.view, ShellView.approvals);
    await Future<void>.delayed(Duration.zero);
    expect(shell.listed, ShellView.approvals);
    await cubit.close();
  });

  testWidgets('held-by line links to the prefilled rules builder', (
    tester,
  ) async {
    AccessArgs? sent;
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder: (context, state) => Scaffold(
            body: CycleHeldByLine(
              strings: const Strings('en'),
              node: parityNode({
                'stepId': 'step-9',
                'roleCode': null,
                'personNames': <String>[],
              }),
              canWriteRules: true,
            ),
          ),
        ),
        GoRoute(
          path: FlowRoute.access.path,
          name: FlowRoute.access.name,
          builder: (context, state) {
            sent = state.extra as AccessArgs?;
            return const Scaffold(body: Text('rules'));
          },
        ),
      ],
    );
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    expect(find.textContaining('no holder yet'), findsOneWidget);
    await tester.tap(find.text('Give this stage to one person'));
    await tester.pumpAndSettle();
    expect(sent?.grantStepId, 'step-9');
    expect(sent?.canWriteRules, isTrue);
    expect(sent?.canAccess, isFalse);
    expect(sent?.canRules, isTrue);
  });

  /// The rules section as the access screen mounts it: the cubit carries the writer flag and the
  /// stage the cycle board sent, and the section only shows what that cubit loaded.
  Widget section({required bool canWrite}) => MultiBlocProvider(
    providers: [
      BlocProvider(create: (_) => LocaleCubit('en')),
      BlocProvider(create: (_) => NoticeCubit()),
      BlocProvider(
        create: (_) => RulesCubit(
          ParityRulesRepo(),
          NoticeCubit(),
          canWrite: canWrite,
          grantStepId: 'step-9',
        ),
      ),
    ],
    child: const MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(
          child: RulesBody(strings: Strings('en')),
        ),
      ),
    ),
  );

  testWidgets('the rules section opens the grant builder for writers only', (
    tester,
  ) async {
    await tester.pumpWidget(section(canWrite: true));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.byType(RuleDraftSheet), findsOneWidget);
  });

  testWidgets('the rules section keeps the grant builder shut for readers', (
    tester,
  ) async {
    await tester.pumpWidget(section(canWrite: false));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.byType(RuleDraftSheet), findsNothing);
  });
}
