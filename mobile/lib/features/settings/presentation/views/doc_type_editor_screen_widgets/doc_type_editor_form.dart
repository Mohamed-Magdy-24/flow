import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/doc_type_editor_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_page.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';

/// The editor form itself. The draft, saving and the template upload
/// live in [DocTypeEditorCubit]; only the platform file picker stays
/// here. The loaded definition fills the draft once per load.
class DocTypeEditorForm extends StatelessWidget {
  const DocTypeEditorForm({super.key, required this.typeId});

  final String? typeId;

  bool get _creating => typeId == null;

  Future<void> _save(BuildContext context) async {
    final saved = await context.read<DocTypeEditorCubit>().saveDraft();
    if (saved && context.mounted) {
      FlowPop.safePop<Object?>(context, true);
    }
  }

  Future<void> _uploadTemplate(BuildContext context) async {
    final cubit = context.read<DocTypeEditorCubit>();
    if (typeId == null || cubit.form.value.templateBusy) return;
    final notice = context.read<NoticeCubit>();
    fp.PlatformFile? picked;
    try {
      picked = await fp.FilePicker.pickFile(
        type: fp.FileType.custom,
        allowedExtensions: TemplateFileExtension.allowed,
      );
    } catch (_) {
      notice.show('attachments.pickerUnavailable');
      return;
    }
    if (picked == null || !context.mounted) return;
    final file = picked;
    await cubit.uploadTemplate(file.name, file.readAsBytes);
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final cubit = context.read<DocTypeEditorCubit>();
    return BlocListener<DocTypeEditorCubit, ResourceState<DocTypeEditorData>>(
      listenWhen: (previous, current) =>
          current is ResourceLoaded<DocTypeEditorData> &&
          previous is! ResourceLoaded<DocTypeEditorData>,
      listener: (context, state) {
        if (state is ResourceLoaded<DocTypeEditorData>) {
          cubit.applyLoaded(state.data);
        }
      },
      child: Scaffold(
        appBar: FlowTopBar(
          leading: RoundIconButton(
            icon: strings.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
            tooltip: strings('back'),
            onPressed: () => FlowPop.safePop<Object?>(context),
          ),
        ),
        body:
            BlocSelector<
              DocTypeEditorCubit,
              ResourceState<DocTypeEditorData>,
              ({bool loaded, Failure? failure})
            >(
              selector: (state) => (
                loaded: state is ResourceLoaded<DocTypeEditorData>,
                failure: state is ResourceFailed<DocTypeEditorData>
                    ? state.failure
                    : null,
              ),
              builder: (context, phase) => phase.loaded
                  ? ValueListenableBuilder<DocTypeEditorFormState>(
                      valueListenable: cubit.form,
                      builder: (context, form, _) => DocTypeEditorPage(
                        strings: strings,
                        draft: cubit.draft,
                        creating: _creating,
                        saving: form.saving,
                        templateBusy: form.templateBusy,
                        templateFields: form.templateFields,
                        templateOcr: form.templateOcr,
                        onChanged: cubit.changed,
                        onSave: () => _save(context),
                        onUploadTemplate: () => _uploadTemplate(context),
                      ),
                    )
                  : Center(
                      child: phase.failure == null
                          ? const FlowLoading(size: 64)
                          : Text(
                              phase.failure!.sentence(strings),
                              style: flowText(Tk.tSm, color: Palette.muted),
                            ),
                    ),
            ),
      ),
    );
  }
}
