import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_controls.dart';

/// One approval stage: who holds it, what it does, where a return goes,
/// and whether it needs a signature.
class ApprovalStepEditor extends StatelessWidget {
  const ApprovalStepEditor({
    super.key,
    required this.strings,
    required this.draft,
    required this.index,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final int index;
  final VoidCallback onChanged;

  DocTypeStepDraft get step => draft.steps[index];

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Text(
              strings('docadmin.stage').replaceAll('{n}', '${index + 1}'),
              style: flowText(Tk.tSm, w: FontWeight.w600),
            ),
            const Spacer(),
            EditorRowActions(
              strings: strings,
              onMoveUp: () {
                draft.moveStep(index, -1);
                onChanged();
              },
              onMoveDown: () {
                draft.moveStep(index, 1);
                onChanged();
              },
              onRemove: draft.steps.length == 1
                  ? () {}
                  : () {
                      draft.steps.removeAt(index);
                      onChanged();
                    },
            ),
          ],
        ),
        ApprovalStepDropdowns(
          strings: strings,
          draft: draft,
          step: step,
          onChanged: onChanged,
        ),
        DocTypeSwitchTile(
          label: strings('docadmin.stageSignature'),
          value: step.requiresSignature,
          onChanged: (value) {
            step.requiresSignature = value;
            onChanged();
          },
        ),
      ],
    ),
  );
}

/// The stage's holder, action and return dropdowns.
class ApprovalStepDropdowns extends StatelessWidget {
  const ApprovalStepDropdowns({
    super.key,
    required this.strings,
    required this.draft,
    required this.step,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final DocTypeStepDraft step;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      StepHolderDropdowns(
        strings: strings,
        draft: draft,
        step: step,
        onChanged: onChanged,
      ),
      EditorDropdown(
        label: strings('docadmin.action'),
        value: step.action.wire,
        options: [
          for (final action in DocTypeStepAction.values)
            EditorOptionDto(action.wire, strings(action.labelKey)),
        ],
        onPick: (picked) {
          step.action = DocTypeStepAction.fromWire(picked);
          onChanged();
        },
      ),
      EditorDropdown(
        label: strings('docadmin.returnTo'),
        value: step.returnTo.wire,
        options: [
          for (final target in DocTypeStepReturn.values)
            EditorOptionDto(target.wire, strings(target.labelKey)),
        ],
        onPick: (picked) {
          step.returnTo = DocTypeStepReturn.fromWire(picked);
          onChanged();
        },
      ),
    ],
  );
}

/// Who holds the stage: a role, or one named person.
class StepHolderDropdowns extends StatelessWidget {
  const StepHolderDropdowns({
    super.key,
    required this.strings,
    required this.draft,
    required this.step,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final DocTypeStepDraft step;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      EditorDropdown(
        label: strings('docadmin.holder'),
        value: step.holder.wire,
        options: [
          for (final holder in DocTypeStepHolder.values)
            EditorOptionDto(holder.wire, strings(holder.labelKey)),
        ],
        onPick: (picked) {
          step.setHolder(DocTypeStepHolder.fromWire(picked), draft.people);
          onChanged();
        },
      ),
      if (step.assigneeUserId != null)
        EditorDropdown(
          label: strings('docadmin.person'),
          value: step.assigneeUserId!,
          options: step.personOptions(draft.people),
          onPick: (picked) {
            step.setPerson(picked, draft.people);
            onChanged();
          },
        )
      else
        EditorDropdown(
          label: strings('docadmin.role'),
          value: step.roleCode ?? '',
          options: [
            for (final role in draft.roles)
              EditorOptionDto(role, strings('roles.$role')),
          ],
          onPick: (picked) {
            step.roleCode = picked;
            onChanged();
          },
        ),
    ],
  );
}
