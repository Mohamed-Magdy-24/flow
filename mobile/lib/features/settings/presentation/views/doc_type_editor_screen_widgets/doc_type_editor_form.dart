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
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/doc_type_editor_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_page.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';

/// The editor form itself. The draft holds the definition; this state only
/// owns what is in flight - saving, and a template upload being read.
class DocTypeEditorForm extends StatefulWidget {
  const DocTypeEditorForm({super.key, required this.typeId});

  final String? typeId;

  @override
  State<DocTypeEditorForm> createState() => _DocTypeEditorFormState();
}

class _DocTypeEditorFormState extends State<DocTypeEditorForm> {
  final _draft = DocTypeEditorDraft();
  bool _saving = false;
  bool _templateBusy = false;
  List<TemplateFieldDto> _templateFields = const [];
  bool _templateOcr = false;

  bool get _creating => widget.typeId == null;

  void _changed() => setState(() {});

  Future<void> _save() async {
    setState(() => _saving = true);
    final saved = await context.read<DocTypeEditorCubit>().save(
      _draft.saveBody(),
      code: _draft.code.text.trim(),
    );
    if (!mounted) return;
    if (saved) {
      context.safePop<Object?>(true);
    } else {
      setState(() => _saving = false);
    }
  }

  Future<void> _uploadTemplate() async {
    final typeId = widget.typeId;
    if (typeId == null || _templateBusy) return;
    final repository = context.read<AdminRepository>();
    fp.PlatformFile? picked;
    try {
      picked = await fp.FilePicker.pickFile(
        type: fp.FileType.custom,
        allowedExtensions: const ['pdf', 'png', 'jpg', 'jpeg'],
      );
    } catch (_) {
      return;
    }
    if (picked == null || !mounted) return;
    setState(() => _templateBusy = true);
    try {
      final result = await repository.uploadPdfTemplate(
        typeId,
        picked.name,
        await picked.readAsBytes(),
      );
      if (!mounted) return;
      setState(() {
        _templateFields = [
          for (final field in result.list('fields'))
            TemplateFieldDto.fromPayload(field),
        ];
        _templateOcr = result.boolean('ocr');
      });
    } catch (error) {
      if (mounted) context.read<NoticeCubit>().fail(error);
    } finally {
      if (mounted) setState(() => _templateBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return BlocListener<DocTypeEditorCubit, ResourceState<DocTypeEditorData>>(
      listenWhen: (previous, current) =>
          current is ResourceLoaded<DocTypeEditorData> &&
          previous is! ResourceLoaded<DocTypeEditorData>,
      listener: (context, state) {
        if (state is ResourceLoaded<DocTypeEditorData>) {
          setState(() => _draft.applyData(state.data));
        }
      },
      child: Scaffold(
        appBar: FlowTopBar(
          leading: RoundIconButton(
            icon: strings.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
            tooltip: strings('back'),
            onPressed: () => context.safePop<Object?>(),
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
                  ? DocTypeEditorPage(
                      strings: strings,
                      draft: _draft,
                      creating: _creating,
                      saving: _saving,
                      templateBusy: _templateBusy,
                      templateFields: _templateFields,
                      templateOcr: _templateOcr,
                      onChanged: _changed,
                      onSave: _save,
                      onUploadTemplate: _uploadTemplate,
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
