import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/productivity/reports_cubit.dart';
import 'package:flow_mobile/features/productivity/reports_dtos.dart';
import 'package:flow_mobile/features/productivity/reports_screen.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

import 'reports_guide_fakes.dart';

void main() {
  test('setup checklist parses and renders like the web page', () async {
    final view = await FakeProductivityRepository().setupAssistant();
    expect(view.steps.length, 3, reason: 'keyless row skipped');
    expect(view.percentComplete, 40);
    expect(view.ready, isFalse);
    final en = SetupChecklistDto.fromView(view, const Strings('en'));
    expect(en.summary, '40% of the required setup is done');
    expect(en.rows.map((r) => r.title), [
      'Add a location',
      'Invite people and give roles',
      'Raise the first paper',
    ]);
    expect(en.rows.map((r) => r.stateLabel), [
      'Done',
      'Still needed',
      'Still needed',
    ]);
    expect(en.rows.map((r) => r.target), ['locations', 'users', null]);
    final ar = SetupChecklistDto.fromView(view, const Strings('ar'));
    expect(ar.rows.first.title, 'أضف موقعًا');
    expect(ar.summary, contains('40'));
  });

  test('report kinds mirror the web paths and file names', () {
    expect(
      ReportKind.departments.path(ReportFormat.csv),
      '/reports/departments?format=csv',
    );
    expect(
      ReportKind.people.path(ReportFormat.xlsx),
      '/reports/people?format=xlsx',
    );
    expect(
      ReportKind.audit.path(ReportFormat.pdf),
      '/audit-log/export?format=pdf',
    );
    expect(
      ReportKind.departments.fileName(ReportFormat.pdf),
      'papers-by-department.pdf',
    );
    expect(
      ReportKind.people.fileName(ReportFormat.csv),
      'papers-by-person.csv',
    );
    expect(ReportKind.audit.fileName(ReportFormat.xlsx), 'audit-log.xlsx');
  });

  test('reports cubit loads, downloads, and notices a refusal', () async {
    final productivity = FakeProductivityRepository();
    final notice = NoticeCubit();
    final cubit = ReportsCubit(productivity, FakeProfileRepository(), notice);
    await Future<void>.delayed(Duration.zero);
    expect(cubit.state.setup?.steps.length, 3);
    expect(cubit.state.me?.id, 'u1');
    expect(await cubit.download(ReportKind.people, ReportFormat.csv), [
      1,
      2,
      3,
    ]);
    expect(productivity.downloads, ['/reports/people?format=csv']);
    productivity.refuseDownloads = true;
    expect(await cubit.download(ReportKind.audit, ReportFormat.pdf), isNull);
    expect(notice.state, isNotNull);
    expect(cubit.state.downloading, isNull);
    await cubit.close();
    await notice.close();
  });

  testWidgets('reports page shows checklist and nine format buttons', (
    tester,
  ) async {
    await tester.pumpWidget(
      MultiBlocProvider(
        providers: [
          BlocProvider(create: (_) => LocaleCubit('en')),
          BlocProvider(create: (_) => NoticeCubit()),
        ],
        child: MultiRepositoryProvider(
          providers: [
            RepositoryProvider<ProductivityRepository>.value(
              value: FakeProductivityRepository(),
            ),
            RepositoryProvider<ProfileRepository>.value(
              value: FakeProfileRepository(),
            ),
          ],
          child: const MaterialApp(home: ReportsScreen()),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(find.text('Reports and tools'), findsOneWidget);
    expect(find.text('Setup assistant'), findsOneWidget);
    expect(find.text('Add a location'), findsOneWidget);
    expect(find.text('Reports'), findsOneWidget);
    expect(find.text('Papers by department'), findsOneWidget);
    expect(find.text('Papers by person'), findsOneWidget);
    expect(find.text('Audit log export'), findsOneWidget);
    for (final label in ['CSV', 'XLSX', 'PDF']) {
      expect(find.text(label), findsNWidgets(3), reason: label);
    }
  });
}
