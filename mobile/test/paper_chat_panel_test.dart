import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/di/service_locator.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_chat_repository.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_chat_panel.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

import 'paper_chat_fakes.dart';

Future<void> _pumpPanel(
  WidgetTester tester,
  FakePaperChat api, {
  Strings t = const Strings('en'),
}) async {
  await getIt.reset(dispose: false);
  getIt.registerSingleton<PaperChatRepository>(api);
  getIt.registerSingleton<ProfileRepository>(FakeChatProfile());
  getIt.registerSingleton<NoticeCubit>(NoticeCubit());
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(
          child: PaperChatPanel(documentId: 'doc1', t: t),
        ),
      ),
    ),
  );
  await tester.pump();
  await tester.pump();
}

/// Unmounts so the cubit's poll timer is cancelled before the test ends.
Future<void> _unmount(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox());
  await tester.pump();
}

void main() {
  testWidgets('shows the paper chat and sends a message', (tester) async {
    final api = FakePaperChat();
    await _pumpPanel(tester, api);
    expect(find.text('Chat'), findsOneWidget);
    expect(find.text('Please check the totals'), findsOneWidget);
    expect(find.text('Mona'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'On it');
    await tester.pump();
    await tester.tap(find.text('Send'));
    await tester.pump();
    await tester.pump();
    expect(api.posts.single.body, 'On it');
    expect(api.posts.single.mentions, isEmpty);
    expect(find.text('On it'), findsOneWidget);
    await _unmount(tester);
  });

  testWidgets('typing @ opens inline options and inserts the mention', (
    tester,
  ) async {
    final api = FakePaperChat();
    await _pumpPanel(tester, api);
    expect(find.text('Mention someone'), findsOneWidget);
    expect(find.textContaining('Type @ and part of a name'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '@om');
    await tester.pump();
    expect(find.text('@Omar'), findsOneWidget);
    expect(find.text('@Me Myself'), findsNothing);
    expect(find.byType(BottomSheet), findsNothing);
    await tester.tap(find.byKey(const ValueKey('paper-chat-mention-u3')));
    await tester.pump();
    final field = tester.widget<TextField>(find.byType(TextField));
    expect(field.controller!.text, '@Omar ');
    expect(field.controller!.selection.baseOffset, 6);
    expect(find.text('@Omar'), findsOneWidget);

    await tester.enterText(find.byType(TextField), '@Omar totals?');
    await tester.pump();
    await tester.tap(find.text('Send'));
    await tester.pump();
    await tester.pump();
    expect(api.posts.single.body, '@Omar totals?');
    expect(api.posts.single.mentions, ['u3']);
    expect(find.text('@Omar'), findsNothing);
    expect(field.controller!.text, isEmpty);
    await _unmount(tester);
  });

  testWidgets('nobody matching, arrows, Enter and Escape on the combobox', (
    tester,
  ) async {
    final api = FakePaperChat();
    await _pumpPanel(tester, api);
    await tester.tap(find.byType(TextField));
    await tester.enterText(find.byType(TextField), '@zzz');
    await tester.pump();
    expect(find.text('Nobody matches'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '@');
    await tester.pump();
    expect(find.text('@Mona'), findsOneWidget);
    expect(find.text('@Omar'), findsOneWidget);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pump();
    final field = tester.widget<TextField>(find.byType(TextField));
    expect(field.controller!.text, '@Omar ');
    await tester.enterText(find.byType(TextField), '@Omar @mo');
    await tester.pump();
    expect(find.text('@Mona'), findsOneWidget);
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pump();
    expect(find.text('@Mona'), findsNothing);
    await _unmount(tester);
  });

  testWidgets('arabic panel shows the empty note and composer', (tester) async {
    final api = FakePaperChat()..items = [];
    await _pumpPanel(tester, api, t: const Strings('ar'));
    expect(find.text('المحادثة'), findsOneWidget);
    expect(find.textContaining('لا توجد رسائل بعد'), findsOneWidget);
    expect(find.text('إرسال'), findsOneWidget);
    expect(find.text('الإشارة إلى شخص'), findsOneWidget);
    expect(find.textContaining('اكتب @ وجزءًا من الاسم'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '@om');
    await tester.pump();
    expect(find.text('@Omar'), findsOneWidget);
    await _unmount(tester);
  });
}
