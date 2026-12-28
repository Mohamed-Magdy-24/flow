import 'dart:async';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

class _HomeRepository implements HomeRepository {
  final result = Completer<HomeSummary>();
  @override
  String? activeSite;
  @override
  Future<HomeSummary> summary({
    required bool approver,
    required bool dashboards,
  }) => result.future;
}

Widget _app(_HomeRepository repository) =>
    RepositoryProvider<HomeRepository>.value(
      value: repository,
      child: BlocProvider(
        create: (_) => LocaleCubit('en'),
        child: MaterialApp(
          theme: flowTheme(),
          home: Scaffold(
            body: HomeView(
              me: const HomeAccountDto(fullName: 'Sara', dashboards: false),
              approver: true,
              onOpenDoc: (_) {},
              onGo: (_) {},
              now: () => DateTime(2026, 12, 14, 10),
            ),
          ),
        ),
      ),
    );

void main() {
  final strings = Strings('en');
  final zero = strings('home.subtitle')
      .replaceAll('{awaiting}', '0')
      .replaceAll('{mine}', '0');
  testWidgets('pending greeting and approval chip show no count until loaded', (
    tester,
  ) async {
    final repo = _HomeRepository();
    await tester.pumpWidget(_app(repo));
    await tester.pump();
    expect(find.text(zero), findsNothing);
    expect(
      find.descendant(of: find.byType(FilledButton), matching: find.text('0')),
      findsNothing,
    );
    repo.result.complete(
      const HomeSummary(
        awaiting: 0,
        review: 0,
        returned: 0,
        dashboard: null,
        recent: [],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(zero), findsOneWidget);
    expect(
      find.descendant(of: find.byType(FilledButton), matching: find.text('0')),
      findsOneWidget,
    );
  });

  testWidgets('failed counts show retry, not zeros', (tester) async {
    final repo = _HomeRepository();
    await tester.pumpWidget(_app(repo));
    repo.result.completeError(ApiException(503));
    await tester.pumpAndSettle();
    expect(find.text(zero), findsNothing);
    expect(find.text(strings('retry')), findsOneWidget);
  });
}
