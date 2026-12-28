import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rule_draft_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_option_picker.dart';

/// Who the draft rule is about: the kind, then the one picker that
/// kind names — a person, a role, a department or a location.
class RuleSubjectFields extends StatelessWidget {
  const RuleSubjectFields({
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
    final subject = draft.subject;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        RulesCodePicker(
          strings: t,
          label: t('rules.field.subject'),
          value: subject.kind.wire,
          codes: [for (final kind in RuleSubjectKind.offered) kind.wire],
          labelOf: (code) => t(RuleSubjectKind.parse(code).labelKey),
          onChanged: (code) => cubit.subjectKind(RuleSubjectKind.parse(code)),
        ),
        if (subject.kind == RuleSubjectKind.person) ...[
          const SizedBox(height: Tk.s3),
          RulesOptionPicker(
            strings: t,
            label: t('rules.field.person'),
            value: subject.userId,
            options: reference.people,
            onChanged: cubit.subjectPerson,
          ),
        ],
        if (subject.kind == RuleSubjectKind.role) ...[
          const SizedBox(height: Tk.s3),
          RulesCodePicker(
            strings: t,
            label: t('rules.field.role'),
            value: subject.roleCode,
            codes: RuleVocabulary.roleCodes,
            labelOf: (code) => t('roles.$code'),
            onChanged: cubit.subjectRole,
          ),
        ],
        if (subject.kind == RuleSubjectKind.factory) ...[
          const SizedBox(height: Tk.s3),
          RulesOptionPicker(
            strings: t,
            label: t('rules.field.factory'),
            value: subject.siteId,
            options: reference.sites,
            onChanged: cubit.subjectSite,
          ),
        ],
        if (subject.kind == RuleSubjectKind.department) ...[
          const SizedBox(height: Tk.s3),
          RulesOptionPicker(
            strings: t,
            label: t('rules.field.department'),
            value: subject.departmentId,
            options: reference.departments,
            onChanged: cubit.subjectDepartment,
          ),
        ],
      ],
    );
  }
}
