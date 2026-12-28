import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/automation/domain/automation_canvas_editing.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_patch.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_cubit.dart';

import 'automation_canvas_support.dart';

/// Editing parity: the phone saves the drawing the web would save.
void main() {
  AutomationDefinition board() =>
      AutomationWorkflowDetail.fromPayload(canvasDetailPayload()).definition;
  test('config round-trips, preserving fields no editor shows', () {
    final definition = AutomationDefinition.fromPayload(
      PayloadDto({
        'nodes': [
          {
            'id': 'a',
            'kind': 'action',
            'labelEn': 'Hook',
            'labelAr': 'خطاف',
            'x': 1,
            'y': 2,
            'config': {
              'action': 'webhook',
              'url': 'https://example.test/hook',
              'method': 'PUT',
              'headers': {'X-Team': 'ops'},
              'timeoutMs': 5000,
              'body': '{"a":1}',
              'comments': [
                {
                  'id': 'c-1',
                  'authorId': 'u1',
                  'authorName': 'Magdy',
                  'body': 'Check with CFO',
                  'at': '2026-12-28T00:00:00Z',
                },
              ],
            },
          },
          {
            'id': 'c',
            'kind': 'action',
            'labelEn': 'Raise',
            'labelAr': 'إنشاء',
            'x': 3,
            'y': 4,
            'config': {
              'action': 'create_paper',
              'typeCode': 'PR',
              'siteFrom': 'fixed',
              'siteId': '11111111-1111-1111-1111-111111111111',
              'creatorFrom': 'fixed',
              'creatorId': '22222222-2222-2222-2222-222222222222',
              'summary': 'S',
              'amount': '10',
              'currency': 'EGP',
              'values': {'dept': 'ops'},
              'submit': true,
            },
          },
          {
            'id': 't',
            'kind': 'trigger',
            'labelEn': 'Daily',
            'labelAr': 'يومي',
            'x': 0,
            'y': 0,
            'config': {
              'type': 'schedule',
              'schedule': {'kind': 'daily', 'time': '07:30'},
              'typeCodes': ['PR'],
              'condition': {
                'op': 'and',
                'items': [
                  {'field': 'paper.amount', 'cmp': 'gt', 'value': '5'},
                  {'field': 'paper.status', 'cmp': 'eq', 'value': 'open'},
                ],
              },
            },
          },
        ],
        'edges': <Object?>[],
      }),
    );
    final payload = definition.toPayload();
    final nodes = payload['nodes']! as List<Object?>;
    final hook =
        (nodes[0]! as Map<String, Object?>)['config']! as Map<String, Object?>;
    expect(hook['headers'], {'X-Team': 'ops'});
    expect(hook['timeoutMs'], 5000);
    expect(hook['method'], 'PUT');
    expect((hook['comments']! as List<Object?>).length, 1);
    final raise =
        (nodes[1]! as Map<String, Object?>)['config']! as Map<String, Object?>;
    expect(raise['values'], {'dept': 'ops'});
    expect(raise['siteFrom'], 'fixed');
    expect(raise['currency'], 'EGP');
    final trigger =
        (nodes[2]! as Map<String, Object?>)['config']! as Map<String, Object?>;
    expect(trigger['schedule'], {'kind': 'daily', 'time': '07:30'});
    expect(trigger['typeCodes'], ['PR']);
    final condition = trigger['condition']! as Map<String, Object?>;
    expect(condition['op'], 'and');
    expect((condition['items']! as List<Object?>).length, 2);
  });
  test('connect refuses a taken side and a full branch, web-style', () {
    final definition = board();
    final taken = automationConnect(
      definition,
      from: 'c',
      to: 'e',
      side: 'true',
    );
    expect(taken.refusal, AutomationConnectRefusal.sideTaken);
    expect(taken.side, 'true');
    final full = automationConnect(definition, from: 'c', to: 'e', side: null);
    expect(full.refusal, AutomationConnectRefusal.branchFull);
    final duplicate = automationConnect(
      definition,
      from: 't',
      to: 'c',
      side: null,
    );
    expect(duplicate.definition!.edges.length, definition.edges.length);
  });
  test('add, wire, tidy, delete and undo through the cubit', () async {
    final repo = RecordingCanvasRepo(
      AutomationWorkflowDetail.fromPayload(canvasDetailPayload()),
    );
    final cubit = WorkflowCanvasCubit(repo, 'w1');
    await cubit.stream.firstWhere(
      (s) => s is ResourceLoaded<WorkflowCanvasData>,
    );
    cubit.addNode('wait', labelEn: 'Wait', labelAr: 'انتظار');
    var data = (cubit.state as ResourceLoaded<WorkflowCanvasData>).data;
    final added = data.definition.nodes.last;
    expect(added.kind, 'wait');
    expect(added.config.waitKind, 'duration');
    expect(data.dirty, isTrue);
    cubit.armConnect('a', null);
    final wired = cubit.select(added.id);
    expect(wired!.refusal, isNull);
    data = (cubit.state as ResourceLoaded<WorkflowCanvasData>).data;
    expect(
      data.definition.edges.any((e) => e.from == 'a' && e.to == added.id),
      isTrue,
    );
    cubit.patchConfig(added.id, const AutomationConfigPatch(seconds: 90));
    cubit.renameNode(added.id, labelEn: 'Hold');
    data = (cubit.state as ResourceLoaded<WorkflowCanvasData>).data;
    expect(data.definition.nodeById(added.id)!.config.seconds, 90);
    expect(data.definition.nodeById(added.id)!.labelEn, 'Hold');
    cubit.tidy();
    cubit.undo();
    cubit.redo();
    cubit.removeNode(added.id);
    data = (cubit.state as ResourceLoaded<WorkflowCanvasData>).data;
    expect(data.definition.nodeById(added.id), isNull);
    expect(data.definition.edges.any((e) => e.to == added.id), isFalse);
    await cubit.close();
  });
  test('save sends the definition; publish publishes that version', () async {
    final repo = RecordingCanvasRepo(
      AutomationWorkflowDetail.fromPayload(canvasDetailPayload()),
    );
    final cubit = WorkflowCanvasCubit(repo, 'w1');
    await cubit.stream.firstWhere(
      (s) => s is ResourceLoaded<WorkflowCanvasData>,
    );
    cubit.moveNode('t', 10, 5);
    final saved = await cubit.publish();
    expect(saved.versionNo, '9');
    expect(repo.saved!.nodeById('t')!.x, 110);
    expect(repo.publishedVersionId, 'v9');
    final data = (cubit.state as ResourceLoaded<WorkflowCanvasData>).data;
    expect(data.dirty, isFalse);
    expect(data.savedVersionNo, '9');
    await cubit.close();
  });
}
