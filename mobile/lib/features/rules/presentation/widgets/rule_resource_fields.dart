import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rule_draft_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_option_picker.dart';

/// What the draft rule covers: the kind, then the picker or field that
/// kind names — a location, department, type, stage, paper, field, or
/// the two ends of a route.
class RuleResourceFields extends StatelessWidget {
  const RuleResourceFields({
    super.key,
    required this.strings,
    required this.draft,
    required this.reference,
  });

  final Strings strings;
  final RuleDraft draft;
  final RuleReferenceData reference;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<RuleDraftCubit>();
    final resource = draft.resource;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        RulesCodePicker(
          strings: t,
          label: t('rules.field.resource'),
          value: resource.kind.wire,
          codes: [for (final kind in RuleResourceKind.offered) kind.wire],
          labelOf: (code) => t(RuleResourceKind.parse(code).labelKey),
          onChanged: (code) => cubit.resourceKind(RuleResourceKind.parse(code)),
        ),
        if (resource.kind == RuleResourceKind.factory) ...[
          const SizedBox(height: Tk.s3),
          RulesOptionPicker(
            strings: t,
            label: t('rules.field.factory'),
            value: resource.siteId,
            options: reference.sites,
            onChanged: cubit.resourceSite,
          ),
        ],
        if (resource.kind == RuleResourceKind.department) ...[
          const SizedBox(height: Tk.s3),
          RulesOptionPicker(
            strings: t,
            label: t('rules.field.department'),
            value: resource.departmentId,
            options: reference.departments,
            onChanged: cubit.resourceDepartment,
          ),
        ],
        if (resource.kind == RuleResourceKind.documentType) ...[
          const SizedBox(height: Tk.s3),
          RulesOptionPicker(
            strings: t,
            label: t('rules.field.type'),
            value: resource.documentTypeId,
            options: reference.types,
            onChanged: cubit.resourceType,
          ),
        ],
        if (resource.kind == RuleResourceKind.step) ...[
          const SizedBox(height: Tk.s3),
          RulesOptionPicker(
            strings: t,
            label: t('rules.field.stage'),
            value: resource.stepId,
            options: reference.stages,
            onChanged: cubit.resourceStage,
          ),
        ],
        RuleResourceDetailFields(
          strings: t,
          draft: draft,
          reference: reference,
        ),
      ],
    );
  }
}

/// The field, paper and route targets: a typed name or id, or the two
/// locations a route runs between.
class RuleResourceDetailFields extends StatelessWidget {
  const RuleResourceDetailFields({
    super.key,
    required this.strings,
    required this.draft,
    required this.reference,
  });

  final Strings strings;
  final RuleDraft draft;
  final RuleReferenceData reference;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<RuleDraftCubit>();
    final resource = draft.resource;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (resource.kind == RuleResourceKind.field) ...[
          const SizedBox(height: Tk.s3),
          FlowField(
            key: const ValueKey('rule-resource-field'),
            label: t('rules.field.fieldName'),
            initialValue: resource.name ?? '',
            onChanged: cubit.resourceField,
          ),
        ],
        if (resource.kind == RuleResourceKind.paper) ...[
          const SizedBox(height: Tk.s3),
          FlowField(
            key: const ValueKey('rule-resource-paper'),
            label: t('rules.field.paperId'),
            initialValue: resource.paperId ?? '',
            onChanged: cubit.resourcePaper,
          ),
        ],
        if (resource.kind == RuleResourceKind.route) ...[
          const SizedBox(height: Tk.s3),
          RulesOptionPicker(
            strings: t,
            label: t('rules.field.from'),
            value: resource.siteId,
            options: reference.sites,
            onChanged: cubit.resourceSite,
          ),
          const SizedBox(height: Tk.s3),
          RulesOptionPicker(
            strings: t,
            label: t('rules.field.to'),
            value: resource.counterpartSiteId,
            options: reference.sites,
            onChanged: cubit.resourceCounterpart,
          ),
        ],
      ],
    );
  }
}
