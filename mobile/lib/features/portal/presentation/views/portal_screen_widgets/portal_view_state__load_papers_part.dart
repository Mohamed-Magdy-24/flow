// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../portal_screen.dart';

extension _PortalViewStateParts1 on _PortalViewState {
  Future<void> _loadPapers() async {
    final id = _connectionId;
    if (id == null) return;
    final result = await context.read<PortalCubit>().papers(
      id,
      query: _q.text.trim().isEmpty ? null : _q.text.trim(),
      type: _type.text.trim().isEmpty ? null : _type.text.trim(),
      from: _from,
      to: _to,
    );
    if (!_isMounted || result == null) return;
    _updateState(() {
      _papers = result.list('items');
      _papersLoaded = true;
    });
  }

  Future<void> _pickDate(bool isFrom) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked == null || !_isMounted) return;
    final iso =
        '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    _updateState(() => isFrom ? _from = iso : _to = iso);
    await _loadPapers();
  }

  Future<void> _openPdf(PayloadDto paper) async {
    final id = _connectionId;
    if (id == null) return;
    final bytes = await context.read<PortalCubit>().paperPdf(
      id,
      '${paper.value('uuid')}',
    );
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(
        fileName: 'eta-${paper.value('uuid')}.pdf',
        bytes: Uint8List.fromList(bytes),
      );
    } catch (_) {
      // No save dialog on this platform; the bytes were still fetched.
    }
  }

  Future<void> _act(PayloadDto paper, String action) async {
    final id = _connectionId;
    if (id == null) return;
    final t = context.read<LocaleCubit>().state;
    String? reason;
    if (action != 'accept') {
      final controller = TextEditingController();
      reason = await showDialog<String>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: Text(
            t(action == 'reject' ? 'portal.reject' : 'portal.cancelPaper'),
          ),
          content: FlowField(
            label: t('portal.reason'),
            controller: controller,
            hint: t('portal.reasonHint'),
            rtlAware: true,
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(),
              child: Text(t('cancel')),
            ),
            FilledButton(
              onPressed: () =>
                  Navigator.of(dialogContext).pop(controller.text.trim()),
              child: Text(
                t(action == 'reject' ? 'portal.reject' : 'portal.cancelPaper'),
              ),
            ),
          ],
        ),
      );
      if (reason == null || reason.isEmpty || !_isMounted) return;
    }
    final ok = await context.read<PortalCubit>().act(
      id,
      '${paper.value('uuid')}',
      action: action,
      reason: reason,
    );
    if (ok && _isMounted) await _loadPapers();
  }
}
