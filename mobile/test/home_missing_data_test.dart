import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

class _StubHomeRepository implements HomeRepository {
  _StubHomeRepository(this.result);
  final HomeSummary result;
  @override
  String? activeSite;
  @override
  Future<HomeSummary> summary({
    required bool approver,
    required bool dashboards,
  }) async => result;
}

void main() {
  const strings = Strings('en');

  testWidgets('malformed dashboard and recent payloads render without nulls', (
    tester,
  ) async {
    final repository = _StubHomeRepository(
      HomeSummary(
        awaiting: null,
        review: 3,
        returned: 1,
        dashboard: HomeDashboardData.fromPayload(
          const PayloadDto({
            'byMonth': [
              {'approved': 3},
            ],
            'pendingByStage': [
              {'stepNo': 1, 'roleCode': 'ZZZ'},
            ],
            'returnedRate': {'submitted': 0},
          }),
        ),
        recent: [
          RecentDocumentRow.fromPayload(const PayloadDto({'summary': 'No id'})),
          RecentDocumentRow.fromPayload(
            const PayloadDto({'id': 'doc-1', 'summary': 'Invoice'}),
          ),
        ],
      ),
    );
    await tester.pumpWidget(
      RepositoryProvider<HomeRepository>.value(
        value: repository,
        child: BlocProvider(
          create: (_) => LocaleCubit('en'),
          child: MaterialApp(
            theme: flowTheme(),
            home: Scaffold(
              body: HomeView(
                me: const HomeAccountDto(fullName: null, dashboards: false),
                approver: true,
                onOpenDoc: (_) {},
                onGo: (_) {},
                now: () => DateTime(2026, 12, 14, 10),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('null'), findsNothing);
    expect(find.text('Invoice'), findsOneWidget);
    expect(find.text(strings('home.noPending')), findsOneWidget);
  });
}
