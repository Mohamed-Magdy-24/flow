// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts2 on _DocTypeEditorFormState {
  /// Photograph or pick the printed paper (or its PDF/scan): the server reads its labels
  /// and empty boxes and proposes the field map, shown here to check before confirming.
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
    if (picked == null || !_isMounted) return;
    _updateState(() => _templateBusy = true);
    try {
      final result = await repository.uploadPdfTemplate(
        typeId,
        picked.name,
        await picked.readAsBytes(),
      );
      if (!_isMounted) return;
      _updateState(() {
        _templateFields = [
          for (final f in (result.value('fields') as List? ?? const []))
            PayloadDto.fromDynamic(f as Map),
        ];
        _templateOcr = result.boolean('ocr') == true;
      });
    } catch (error) {
      if (_isMounted) context.read<NoticeCubit>().fail(error);
    } finally {
      if (_isMounted) _updateState(() => _templateBusy = false);
    }
  }
}
