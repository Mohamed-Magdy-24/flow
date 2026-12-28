import 'package:flow_mobile/features/automation/domain/entities/automation_canvas_options.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_run_detail.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow_draft.dart';

/// What the phone can do with automations: everything the web's workflows
/// and runs pages do — create, edit, publish, pause, resume and archive a
/// workflow, cancel a live run, replay a dead step. Every route behind
/// this is gated server-side on `admin.automations`, and the drawer only
/// offers these screens to accounts holding that capability. The canvas
/// is edited here exactly as on the web: cards, wires, inspector fields,
/// save as draft, then publish that saved version.
abstract interface class AutomationRepository {
  /// Every workflow this account may see, with its state, version, trigger and last-day counts.
  Future<List<AutomationWorkflow>> workflows();

  /// One workflow with the definition its canvas shows: the open draft
  /// when there is one, else the published version.
  Future<AutomationWorkflowDetail> workflowDetail(String id);

  /// The runs, newest first. [status] and [workflowId] narrow the list the way the web's filters do.
  Future<List<AutomationRun>> runs({String? status, String? workflowId});

  /// One run with its workflow, the version it ran, the event that woke it and every step.
  Future<AutomationRunDetail> run(String id);

  /// The accounts and factories the create/edit form picks from.
  Future<AutomationFormOptions> formOptions();

  /// Creates a draft workflow, as the web's new-workflow form does.
  Future<void> create(AutomationWorkflowDraft draft);

  /// Saves a workflow's own settings (names, factory, owner, acting account).
  Future<void> update(String id, AutomationWorkflowDraft draft);

  /// Publishes the workflow's current draft version, as the web's draft-row Publish does.
  Future<void> publish(String id);

  /// Saves the drawing as the open draft, as the web canvas's Save does;
  /// the answer carries the version and every issue still standing.
  Future<AutomationDefinitionSave> saveDefinition(
    String id,
    AutomationDefinition definition,
  );

  /// Publishes one saved version by id, as the web canvas's Publish does
  /// after saving — never whatever draft happens to be open.
  Future<void> publishVersion(String id, String versionId);

  /// The people, paper types and roles the canvas inspector picks from.
  Future<AutomationCanvasOptions> canvasOptions();

  /// Pauses a live workflow; the server refuses any other state.
  Future<void> pause(String id);

  /// Resumes a paused workflow; the server refuses one never published.
  Future<void> resume(String id);

  /// Archives the workflow (the web's Archive; there is no hard delete).
  Future<void> archive(String id);

  /// Cancels a queued, running or waiting run.
  Future<void> cancelRun(String id);

  /// Queues a dead or failed step again.
  Future<void> replayStep(String id);
}
