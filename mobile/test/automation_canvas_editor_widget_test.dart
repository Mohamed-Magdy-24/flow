import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_cubit.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_canvas_view.dart';

import 'automation_canvas_support.dart';

/// The editor on screen, in Arabic: tools present, inspector opens.
void main() {
  testWidgets('the editor renders tools and inspector in Arabic', (
    tester,
  ) async {
    final repo = FakeCanvasRepo(
      AutomationWorkflowDetail.fromPayload(canvasDetailPayload()),
    );
    await tester.pumpWidget(
      MaterialApp(
        home: MultiBlocProvider(
          providers: [
            BlocProvider(create: (_) => LocaleCubit('ar')),
            BlocProvider(create: (_) => WorkflowCanvasCubit(repo, 'w1')),
          ],
          child: const AutomationCanvasView(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    const ar = Strings('ar');
    expect(find.text(ar('automationCanvasSaveDraft')), findsOneWidget);
    expect(find.text(ar('automationCanvasPublish')), findsOneWidget);
    expect(find.text(ar('canvasUndo')), findsOneWidget);
    await tester.tap(find.text('أُرسلت').first);
    await tester.pumpAndSettle();
    expect(find.text(ar('automationCanvasLabelAr')), findsWidgets);
  });
}
