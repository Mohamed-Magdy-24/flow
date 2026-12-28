import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_run_detail.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_run_detail_dto.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_run_dto.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_workflow_dto.dart';
import 'package:flow_mobile/features/insight/domain/entities/dashboard_summary.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/department_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/insight_phase.dart';
import 'package:flutter_test/flutter_test.dart';

const _t = Strings('en');
final _now = DateTime.utc(2026, 12, 27, 12);

void main() {
  group('automation DTOs', () {
    test('status enum carries its tone and unknown stays neutral', () {
      expect(AutomationStatus.fromCode('succeeded').tone, Tone.success);
      expect(AutomationStatus.fromCode('dead').tone, Tone.danger);
      expect(AutomationStatus.fromCode('running').tone, Tone.warning);
      expect(AutomationStatus.fromCode('mystery').tone, Tone.neutral);
    });

    test('workflow card resolves counts and a missing version', () {
      final dto = AutomationWorkflowCardDto.fromWorkflow(
        AutomationWorkflow.fromPayload(
          const PayloadDto({
            'nameEn': 'Nightly checks',
            'status': 'live',
            'stats': {'failed24h': 2, 'deadSteps': 1},
            'trigger': {'type': 'schedule'},
          }),
        ),
        strings: _t,
        busy: false,
      );
      expect(dto.name, 'Nightly checks');
      expect(dto.statusTone, Tone.success);
      expect(dto.metaLine, contains(_t('automationWorkflowsNeverPublished')));
      expect(dto.metaLine, isNot(contains('vnull')));
      expect(dto.failedLabel, contains('2'));
      expect(dto.deadLabel, contains('1'));
      expect(dto.showCounts, isTrue);
    });

    test('run card keeps the id its tap opens and uses now for duration', () {
      final dto = AutomationRunCardDto.fromRun(
        AutomationRun.fromPayload(
          const PayloadDto({
            'id': 'run-9',
            'status': 'running',
            'documentNumber': 'CDV-42',
            'startedAt': '2026-12-27T11:59:30Z',
          }),
        ),
        workflow: null,
        strings: _t,
        now: _now,
      );
      expect(dto.id, 'run-9');
      expect(dto.statusTone, Tone.warning);
      expect(dto.name, _t('automationRunsWorkflowGone'));
      expect(dto.metaLine, contains('CDV-42'));
      expect(dto.metaLine, contains('30'));
    });

    test('run detail hides nothing behind invented values', () {
      final dto = AutomationRunDetailViewDto.fromState(
        ResourceLoaded(
          RunDetailData(
            AutomationRunDetail.fromPayload(
              const PayloadDto({
                'run': {
                  'status': 'succeeded',
                  'startedAt': '2026-12-27T11:00:00Z',
                  'finishedAt': '2026-12-27T11:00:05Z',
                },
                'workflow': {'nameEn': 'Checks'},
                'version': <String, Object?>{},
                'document': <String, Object?>{},
                'event': {
                  'type': 'manual',
                  'occurredAt': '2026-12-27T11:00:00Z',
                },
                'steps': [
                  {
                    'seq': 1,
                    'nodeId': 'n1',
                    'status': 'succeeded',
                    'nodeKind': 'call',
                    'attempt': 1,
                  },
                ],
              }),
            ),
          ),
        ),
        strings: _t,
        now: _now,
      );
      expect(dto.phase, AutomationPhase.ready);
      expect(dto.showDetail, isTrue);
      expect(
        dto.facts.map((fact) => fact.value),
        contains(_t('automationWorkflowsNeverPublished')),
      );
      expect(dto.steps.single.statusTone, Tone.success);
      expect(dto.steps.single.title, startsWith('1 ·'));
    });
  });

  group('insight DTOs', () {
    test('budget danger only when an allocation was overspent', () {
      final overspent = BudgetCardDto.fromRow(
        BudgetLineRow.fromPayload(
          const PayloadDto({
            'typeNameEn': 'Travel',
            'departmentNameEn': 'Finance',
            'allocated': 100,
            'spent': 120,
            'consumed': 120,
            'remaining': -20,
            'currency': 'EGP',
          }),
        ),
        strings: _t,
      );
      expect(overspent.typeName, 'Travel');
      expect(overspent.departmentName, 'Finance');
      expect(overspent.secondRow.last.danger, isTrue);

      final unset = BudgetCardDto.fromRow(
        BudgetLineRow.fromPayload(
          const PayloadDto({'allocated': 0, 'remaining': -5}),
        ),
        strings: _t,
      );
      expect(unset.firstRow.first.value, _t('budgetsNotSet'));
      expect(unset.secondRow.last.value, _t('budgetsNotSet'));
      expect(unset.secondRow.last.danger, isFalse);
    });

    test('budgets view carries the shown year and departments divide rows', () {
      final budgets = BudgetsViewDto.fromState(
        const ResourceLoaded(<BudgetLineRow>[]),
        strings: _t,
        year: 2027,
        now: _now,
      );
      expect(budgets.phase, InsightPhase.ready);
      expect(budgets.yearLabel, contains('2027'));
      expect(budgets.showEmpty, isTrue);

      final departments = DepartmentsViewDto.fromState(
        ResourceLoaded(
          DashboardSummary(
            byDepartment: [
              DepartmentSummaryRow.fromPayload(
                const PayloadDto({
                  'nameEn': 'Finance',
                  'count': 3,
                  'amount': 50,
                }),
              ),
              DepartmentSummaryRow.fromPayload(
                const PayloadDto({
                  'nameEn': 'Stores',
                  'count': 1,
                  'amount': 10,
                }),
              ),
            ],
            pendingByStage: const [],
            avgApprovalByStage: const [],
            submitted: 0,
            returned: 0,
            avgDecisionHours: null,
          ),
        ),
        strings: _t,
        now: _now,
      );
      expect(departments.rows.map((row) => row.name), ['Finance', 'Stores']);
      expect(departments.rows.map((row) => row.showDivider), [true, false]);
      expect(departments.rows.first.metaLine, startsWith('3'));
    });
  });
}
