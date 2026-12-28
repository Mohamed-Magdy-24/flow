import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/views/eta_settings_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/roles_admin_screen.dart';

import 'roles_eta_test_support.dart';

Widget _app(Widget screen, CatalogFakeRepo repo, {String locale = 'en'}) =>
    MaterialApp(
      home: MultiRepositoryProvider(
        providers: [
          RepositoryProvider<AdminRepository>.value(value: repo),
          RepositoryProvider<ProfileRepository>.value(
            value: CatalogFakeProfile(),
          ),
        ],
        child: MultiBlocProvider(
          providers: [
            BlocProvider(create: (_) => LocaleCubit(locale)),
            BlocProvider(create: (_) => NoticeCubit()),
          ],
          child: screen,
        ),
      ),
    );

void main() {
  testWidgets('roles screen lists the catalogue and opens the editor', (
    tester,
  ) async {
    final repo = CatalogFakeRepo();
    const t = Strings('en');
    await tester.pumpWidget(_app(const RolesAdminScreen(), repo));
    await tester.pumpAndSettle();
    expect(find.text(t('rolesAdmin.title')), findsWidgets);
    expect(find.text('Auditor'), findsOneWidget);
    expect(find.text(t('rolesAdmin.newRole')), findsOneWidget);

    await tester.tap(find.text(t('common.edit')));
    await tester.pumpAndSettle();
    expect(find.text(t('rolesAdmin.flags')), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text(t('rolesAdmin.bundle')),
      200,
      scrollable: find.byType(Scrollable).last,
    );
    expect(find.text(t('rolesAdmin.bundle')), findsOneWidget);
  });

  testWidgets('roles screen speaks Arabic', (tester) async {
    final repo = CatalogFakeRepo();
    const t = Strings('ar');
    await tester.pumpWidget(_app(const RolesAdminScreen(), repo, locale: 'ar'));
    await tester.pumpAndSettle();
    expect(find.text(t('rolesAdmin.title')), findsWidgets);
    expect(find.text('مراجع'), findsOneWidget);
    expect(find.text(t('rolesAdmin.newRole')), findsOneWidget);
  });

  testWidgets('ETA settings shows factory, identity and rates', (tester) async {
    final repo = CatalogFakeRepo();
    const t = Strings('en');
    await tester.pumpWidget(_app(const EtaSettingsScreen(), repo));
    await tester.pumpAndSettle();
    expect(find.text(t('eta.settingsTitle')), findsWidgets);
    expect(find.textContaining('North (BNF)'), findsOneWidget);
    expect(find.text(t('eta.identityTitle')), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text(t('eta.ratesTitle')),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text(t('eta.ratesTitle')), findsOneWidget);
    expect(find.textContaining('T1 / V009'), findsOneWidget);
    expect(find.text(t('eta.addRate')), findsOneWidget);
  });
}
