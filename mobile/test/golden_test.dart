import 'package:flow_mobile/presentation/documents/document_screen.dart';
import 'package:flow_mobile/data/api_client.dart';
import 'package:flow_mobile/presentation/auth/login_screen.dart';
import 'support/fake_server.dart';
import 'support/harness.dart';
import 'package:flow_mobile/src/screens.dart';
import 'package:flow_mobile/presentation/settings/settings_screens.dart';
import 'package:flow_mobile/presentation/archive/archive_screens.dart';
import 'package:flow_mobile/presentation/access_requests/access_request_screens.dart';
import 'package:flow_mobile/src/admin.dart';
import 'package:flow_mobile/src/strings.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

/// UI parity: these images were rendered by the code as it was before the architecture refactor. The refactored screens must reproduce them pixel for pixel.
void main() {
  Future<void> shot(WidgetTester tester, String name, Widget Function(ApiClient, Strings) build, String lang, {bool privileged = true}) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(800, 1600);
    addTearDown(tester.view.reset);
    final (api, _) = await fakeServerClient(privileged: privileged);
    final s = Strings(lang);
    await tester.pumpWidget(flowTestApp(api, s, build(api, s), themed: true, debugBanner: false));
    await tester.pumpAndSettle();
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/${name}_$lang.png'));
  }
  Session sess(ApiClient a, Strings s) => Session(a, s, () {}, () {});
  for (final lang in ['en', 'ar']) {
    testWidgets('golden login $lang', (t) => shot(t, 'login', (a, s) => const LoginScreen(), lang));
    testWidgets('golden documents $lang', (t) => shot(t, 'documents', (a, s) => DocumentsScreen(session: sess(a, s)), lang));
    testWidgets('golden document $lang', (t) => shot(t, 'document', (a, s) => DocumentScreen(id: 'd1'), lang));
    testWidgets('golden account $lang', (t) => shot(t, 'account', (a, s) => AccountScreen(), lang));
    testWidgets('golden archive $lang', (t) => shot(t, 'archive', (a, s) => ArchiveScreen(crossSearch: false, onOpenDoc: (_) {}, sites: const [{'id': 's1', 'code': 'F1'}], canUpload: true), lang));
    testWidgets('golden archive item $lang', (t) => shot(t, 'archive_item', (a, s) => ArchiveItemScreen(id: 'a1', onOpenDoc: (_) {}, canUpload: true), lang));
    testWidgets('golden access $lang', (t) => shot(t, 'access', (a, s) => AccessScreen(session: sess(a, s)), lang));
    testWidgets('golden users $lang', (t) => shot(t, 'users', (a, s) => UsersScreen(session: sess(a, s), eff: const {'manageUserRoles': true}, roleCatalog: const ['standard_user', 'dept_manager']), lang));
    testWidgets('golden factories $lang', (t) => shot(t, 'factories', (a, s) => FactoriesScreen(session: sess(a, s)), lang));
    testWidgets('golden doctypes $lang', (t) => shot(t, 'doctypes', (a, s) => DocTypesScreen(session: sess(a, s)), lang));
    testWidgets('golden access requests $lang', (t) => shot(t, 'access_requests', (a, s) => AccessRequestsScreen(), lang));
  }
}
