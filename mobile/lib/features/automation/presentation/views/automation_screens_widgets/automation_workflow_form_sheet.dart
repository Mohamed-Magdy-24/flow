import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_workflow_sheet_title.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/widgets/flow_actions.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow_draft.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_workflow_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_workflow_scope_pickers.dart';

/// The create/edit sheet: the web form's fields — both names, the factory
/// it is scoped to, who is told when it fails, and the account it acts as.
/// A null [workflow] creates; otherwise its settings are edited in place.
class AutomationWorkflowFormSheet extends StatefulWidget {
  const AutomationWorkflowFormSheet({
    super.key,
    required this.cubit,
    this.workflow,
  });

  final WorkflowsCubit cubit;
  final AutomationWorkflowCardDto? workflow;

  @override
  State<AutomationWorkflowFormSheet> createState() =>
      _AutomationWorkflowFormSheetState();
}

class _AutomationWorkflowFormSheetState
    extends State<AutomationWorkflowFormSheet> {
  late final _nameEn = TextEditingController(
    text: widget.workflow?.nameEn ?? '',
  );
  late final _nameAr = TextEditingController(
    text: widget.workflow?.nameAr ?? '',
  );
  late String _siteId = widget.workflow?.siteId ?? '';
  late String _ownerUserId = widget.workflow?.ownerUserId ?? '';
  late String _actingUserId = widget.workflow?.actingUserId ?? '';
  AutomationFormOptions? _options;
  bool _busy = false;

  Strings get _strings => context.read<LocaleCubit>().state;

  AutomationWorkflowDraft get _draft => AutomationWorkflowDraft(
    nameEn: _nameEn.text,
    nameAr: _nameAr.text,
    siteId: _siteId,
    ownerUserId: _ownerUserId,
    actingUserId: _actingUserId,
  );

  @override
  void initState() {
    super.initState();
    _loadOptions();
  }

  @override
  void dispose() {
    _nameEn.dispose();
    _nameAr.dispose();
    super.dispose();
  }

  Future<void> _loadOptions() async {
    try {
      final options = await widget.cubit.formOptions();
      if (mounted) setState(() => _options = options);
    } catch (e) {
      if (mounted) gToast(context, failureText(_strings, e));
    }
  }

  Future<void> _save() async {
    final strings = _strings;
    setState(() => _busy = true);
    try {
      final workflow = widget.workflow;
      if (workflow == null) {
        await widget.cubit.create(_draft);
      } else {
        await widget.cubit.update(workflow.id, _draft);
      }
      if (!mounted) return;
      gToast(context, strings('settingsSaved'));
      FlowPop.safePop<Object?>(context, true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      gToast(context, failureText(strings, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = _strings;
    final options = _options;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Tk.s4,
        Tk.s4,
        Tk.s4,
        MediaQuery.of(context).viewInsets.bottom + Tk.s4,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AutomationWorkflowSheetTitle(
              strings: t,
              name: widget.workflow?.name,
            ),
            const SizedBox(height: Tk.s3),
            AutomationWorkflowNameFields(
              strings: t,
              nameEn: _nameEn,
              nameAr: _nameAr,
              onChanged: () => setState(() {}),
            ),
            const SizedBox(height: Tk.s3),
            AutomationWorkflowScopePickers(
              t: t,
              options: options,
              siteId: _siteId,
              ownerUserId: _ownerUserId,
              actingUserId: _actingUserId,
              onSiteChanged: (value) => setState(() => _siteId = value),
              onOwnerChanged: (value) => setState(() => _ownerUserId = value),
              onActingChanged: (value) => setState(() => _actingUserId = value),
            ),
            const SizedBox(height: Tk.s3),
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              spacing: Tk.s2,
              runSpacing: Tk.s2,
              children: [
                TextButton(
                  onPressed: () => FlowPop.safePop<Object?>(context, false),
                  child: Text(t('cancel')),
                ),
                FilledButton(
                  onPressed: !_draft.valid || _busy ? null : _save,
                  child: Text(
                    widget.workflow == null
                        ? t('automationWorkflowsCreate')
                        : t('save'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// The workflow's two names, English and Arabic.
class AutomationWorkflowNameFields extends StatelessWidget {
  const AutomationWorkflowNameFields({
    super.key,
    required this.strings,
    required this.nameEn,
    required this.nameAr,
    required this.onChanged,
  });

  final Strings strings;
  final TextEditingController nameEn;
  final TextEditingController nameAr;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      FlowField(
        label: strings('automationWorkflowsNameEn'),
        controller: nameEn,
        onChanged: (_) => onChanged(),
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('automationWorkflowsNameAr'),
        controller: nameAr,
        rtlAware: true,
        onChanged: (_) => onChanged(),
      ),
      const SizedBox(height: Tk.s3),
    ],
  );
}
