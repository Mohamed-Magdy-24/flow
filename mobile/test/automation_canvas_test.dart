import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/automation_simulation.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_condition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_cubit.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_dto.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_labels.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_simulation_dto.dart';

import 'automation_canvas_support.dart';

/// The canvas on the phone must draw the same drawing the web editor
/// shows and walk it the same way its test route does.
void main() {
  const en = Strings('en');
  const ar = Strings('ar');

  AutomationWorkflowDetail detail() =>
      AutomationWorkflowDetail.fromPayload(canvasDetailPayload());

  test('the open draft is the drawing, with both versions named', () {
    final d = detail();
    expect(d.definition.nodes.map((n) => n.id), ['t', 'c', 'a', 'e']);
    expect(d.publishedVersionNo, '2');
    expect(d.draftVersionNo, '3');
    final dto = AutomationCanvasViewDto.fromState(
      ResourceLoaded(WorkflowCanvasData.of(d)),
      strings: en,
    );
    expect(dto.title, 'Escalate big papers');
    expect(dto.versionLine, contains('version 2'));
    expect(dto.versionLine, contains('version 3'));
    expect(dto.nodes.first.at.dx, automationCanvasPad);
    expect(dto.edges.map((e) => e.sideLabel), [null, 'True', 'False', null]);
    final dtoAr = AutomationCanvasViewDto.fromState(
      ResourceLoaded(WorkflowCanvasData.of(d)),
      strings: ar,
    );
    expect(dtoAr.title, 'تصعيد الأوراق الكبيرة');
    expect(dtoAr.edges[1].sideLabel, ar('canvasSideTrue'));
  });

  test('without a draft the published drawing shows; empty stays empty', () {
    final published = AutomationWorkflowDetail.fromPayload(
      canvasDetailPayload(draft: false),
    );
    expect(published.definition.nodes.single.id, 'old');
    final empty = AutomationWorkflowDetail.fromPayload(
      PayloadDto({'id': 'w2', 'status': 'draft'}),
    );
    final dto = AutomationCanvasViewDto.fromState(
      ResourceLoaded(WorkflowCanvasData.of(empty)),
      strings: en,
    );
    expect(dto.showEmpty, isTrue);
    expect(dto.versionLine, en('automationCanvasNeverPublished'));
  });

  test('the test route walks the side the sample value chooses', () {
    final definition = detail().definition;
    expect(automationConditionFields(definition), ['paper.amount']);
    final big = simulateAutomation(definition, const [
      AutomationSimInput(field: 'paper.amount', value: '9000'),
    ]);
    expect(big.steps.map((s) => s.nodeId), ['t', 'c', 'a', 'e']);
    expect(big.steps[1].side, 'true');
    expect(big.stop, AutomationSimStop.end);
    final small = simulateAutomation(definition, const [
      AutomationSimInput(field: 'paper.amount', value: '100'),
    ]);
    expect(small.steps.map((s) => s.nodeId), ['t', 'c', 'e']);
    // A value that cannot be read is false, never a pass.
    final unreadable = simulateAutomation(definition, const [
      AutomationSimInput(field: 'paper.amount', value: 'lots'),
    ]);
    expect(unreadable.steps.map((s) => s.nodeId), ['t', 'c', 'e']);
  });

  test('a missing side and a loop stop the way the web says', () {
    AutomationDefinition board(List<Object?> nodes, List<Object?> edges) =>
        AutomationDefinition.fromPayload(
          PayloadDto({'nodes': nodes, 'edges': edges}),
        );
    final missing = simulateAutomation(
      board(
        [
          {
            'id': 'c',
            'kind': 'condition',
            'config': {
              'condition': {'field': 'paper.amount', 'cmp': 'gt', 'value': 5},
            },
          },
          {'id': 'e', 'kind': 'end', 'config': <String, Object?>{}},
        ],
        [
          {'from': 'c', 'to': 'e', 'when': 'true'},
        ],
      ),
      const [],
    );
    expect(missing.stop, AutomationSimStop.missingSide);
    expect(missing.missingSide, 'false');
    final loop = simulateAutomation(
      board(
        [
          {'id': 'l', 'kind': 'loop', 'config': <String, Object?>{}},
          {'id': 'b', 'kind': 'action', 'config': <String, Object?>{}},
          {'id': 'e', 'kind': 'end', 'config': <String, Object?>{}},
        ],
        [
          {'from': 'l', 'to': 'b', 'when': 'body'},
          {'from': 'b', 'to': 'l', 'when': null},
          {'from': 'l', 'to': 'e', 'when': 'done'},
        ],
      ),
      const [],
    );
    expect(loop.steps.map((s) => s.nodeId), ['l', 'b', 'l', 'e']);
    expect(
      simulateAutomation(AutomationDefinition.empty, const []).stop,
      AutomationSimStop.empty,
    );
  });

  test('cubit selects, takes sample values, runs and clears', () async {
    final cubit = WorkflowCanvasCubit(FakeCanvasRepo(detail()), 'w1');
    await cubit.stream.firstWhere(
      (s) => s is ResourceLoaded<WorkflowCanvasData>,
    );
    cubit.select('a');
    var data = (cubit.state as ResourceLoaded<WorkflowCanvasData>).data;
    expect(data.selectedNodeId, 'a');
    final dto = AutomationCanvasViewDto.fromState(cubit.state, strings: en);
    expect(dto.inspector?.label, 'Notify owner');
    expect(
      dto.inspector?.facts.map((f) => f.value),
      contains(en('automationActionNotify')),
    );
    cubit.setInput('paper.amount', '9000');
    cubit.runSimulation();
    data = (cubit.state as ResourceLoaded<WorkflowCanvasData>).data;
    expect(data.result?.steps.length, 4);
    final sim = AutomationSimulationDto.fromData(data, strings: en);
    expect(sim.fields.single.label, en('automationFieldPaperAmount'));
    expect(sim.stopLine, en('canvasTestRunStopEnd'));
    cubit.clearSimulation();
    data = (cubit.state as ResourceLoaded<WorkflowCanvasData>).data;
    expect(data.result, isNull);
    await cubit.close();
  });
}
