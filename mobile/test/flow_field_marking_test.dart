import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/theme/flow_field.dart';
import 'package:material_ui/material_ui.dart';

Widget _host(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  testWidgets('a required field carries an asterisk and is announced', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(_host(const FlowField(label: 'Full name', required: true)));
    expect(find.text('*'), findsOneWidget);
    expect(find.bySemanticsLabel('Full name, Required'), findsOneWidget);
    handle.dispose();
  });

  testWidgets('an optional field says Optional in words, with no asterisk', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(_host(const FlowField(label: 'Job title', optional: true)));
    expect(find.text('Optional'), findsOneWidget);
    expect(find.text('*'), findsNothing);
    expect(find.bySemanticsLabel('Job title, Optional'), findsOneWidget);
    handle.dispose();
  });

  testWidgets('an unmarked field shows neither marking', (tester) async {
    await tester.pumpWidget(_host(const FlowField(label: 'Note')));
    expect(find.text('*'), findsNothing);
    expect(find.text('Optional'), findsNothing);
  });

  testWidgets('a field marked both ways shows only the required marking', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(const FlowField(label: 'Code', required: true, optional: true)),
    );
    expect(find.text('*'), findsOneWidget);
    expect(find.text('Optional'), findsNothing);
  });
}
