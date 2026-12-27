// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../new_document_screen.dart';

extension _NewDocumentFormStateParts3 on _NewDocumentFormState {
  Future<void> _save(bool submit) async {
    final type = _type;
    if (type == null || _siteId == null) return;
    if (!_validate()) return;
    final payload = <String, dynamic>{};
    for (final f in _fields) {
      final raw = (_values[f.value('key')]?.text ?? '').trim();
      if (raw.isEmpty) continue;
      payload['${f.value('key')}'] = f.value('type') == 'number'
          ? parseLocalizedNumber(raw) ?? raw
          : raw;
    }
    final amount = normalizeNumerals(_amount.text.trim());
    final notice = context.read<NoticeCubit>();
    final outcome = await context.read<NewDocumentCubit>().save(
      DocumentDraft(
        typeCode: '${type.value('code')}',
        siteId: _siteId!,
        onBehalfOfId: _onBehalfId,
        summary: _summary.text.trim(),
        amount: amount.isEmpty ? null : amount,
        currency: amount.isEmpty ? null : _currency.text.trim().toUpperCase(),
        payload: PayloadDto.fromDynamic(payload),
      ),
      submit: submit,
    );
    if (outcome == null || !_isMounted) return;
    // The paper exists now; the on-device copy has done its job.
    _autosaveTimer?.cancel();
    await widget.autosaveStore.clear(widget.ownerId);
    if (!_isMounted) return;
    if (outcome.submitFailed) {
      // The draft exists; open it so nothing is created twice.
      final needs = (type.number('minAttachments'))?.toInt() ?? 0;
      if (needs > 0) notice.show('needsAttach', args: {'count': '$needs'});
    }
    context.safePop<Object?>(outcome.draftId);
  }

  Widget _dropdown<T>({
    required String label,
    required T? value,
    required List<DropdownMenuItem<T>> items,
    required ValueChanged<T?> onChanged,
  }) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        label,
        style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
      ),
      const SizedBox(height: Tk.s2),
      DropdownButtonFormField<T>(
        initialValue: value,
        isExpanded: true,
        items: items,
        onChanged: onChanged,
        style: flowText(Tk.tSm),
        decoration: InputDecoration(
          isDense: true,
          filled: true,
          fillColor: Palette.surface,
          constraints: const BoxConstraints(minHeight: Tk.control),
          contentPadding: const EdgeInsets.symmetric(
            horizontal: Tk.s3,
            vertical: 13,
          ),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(Tk.rMd),
            borderSide: BorderSide(color: Palette.borderStrong),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(Tk.rMd),
            borderSide: BorderSide(color: Palette.borderStrong),
          ),
        ),
      ),
    ],
  );
}
