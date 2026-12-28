import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_board_body.dart';

import 'settings_cycle_editor_fakes.dart';

void main() {
  testWidgets('the stage editor opens in English and Arabic', (tester) async {
    tester.view.physicalSize = const Size(800, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final locale = LocaleCubit('en');
    final cubit = CycleBoardCubit(
      FakeCycleAdmin(),
      FakeCycleProfile(),
      FakeCycleCollaboration(),
      NoticeCubit(),
      typeCode: 'CDV',
    );
    await tester.pumpWidget(
      MaterialApp(
        home: MultiBlocProvider(
          providers: [
            RepositoryProvider<AdminRepository>.value(value: FakeCycleAdmin()),
            BlocProvider.value(value: locale),
            BlocProvider.value(value: cubit),
          ],
          child: BlocSelector<LocaleCubit, Strings, String>(
            selector: (strings) => strings.code,
            builder: (context, _) => Scaffold(
              body: CycleBoardBody(
                strings: locale.state,
                title: 'Cash voucher',
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Saved'), findsOneWidget);
    // The first edit button belongs to the approval stage card.
    await tester.tap(find.byTooltip('Edit').first);
    await tester.pumpAndSettle();
    expect(find.text('Approvers needed (parallel)'), findsOneWidget);
    expect(find.text('Stage permissions'), findsWidgets);
    expect(find.text('Papers this node raises'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Branch on the paper').last,
      200,
      scrollable: find.byType(Scrollable).last,
    );
    expect(find.text('Branch on the paper'), findsWidgets);

    locale.toggle();
    await tester.pumpAndSettle();
    expect(find.text('عدد الموافقين المطلوب (بالتوازي)'), findsOneWidget);
    await cubit.close();
    await locale.close();
  });

  testWidgets('an edit marks the board unsaved with its reason', (
    tester,
  ) async {
    final locale = LocaleCubit('en');
    final cubit = CycleBoardCubit(
      FakeCycleAdmin(),
      FakeCycleProfile(),
      FakeCycleCollaboration(),
      NoticeCubit(),
      typeCode: 'CDV',
    );
    await cubit.stream.firstWhere(
      (state) => state is ResourceLoaded<CycleBoardData>,
    );
    cubit.editNode('n1', (node) => node.setOwnerRole(null));
    await tester.pumpWidget(
      MaterialApp(
        home: MultiBlocProvider(
          providers: [
            RepositoryProvider<AdminRepository>.value(value: FakeCycleAdmin()),
            BlocProvider.value(value: locale),
            BlocProvider.value(value: cubit),
          ],
          child: Scaffold(
            body: CycleBoardBody(strings: locale.state, title: 'CDV'),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Unsaved changes'), findsOneWidget);
    expect(find.textContaining('has no holder yet'), findsOneWidget);
    await cubit.close();
    await locale.close();
  });
}
