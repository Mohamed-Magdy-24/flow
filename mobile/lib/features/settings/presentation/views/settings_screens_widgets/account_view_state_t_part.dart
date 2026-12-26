part of '../settings_screens.dart';

extension _AccountViewStateParts1 on _AccountViewState {
  Strings get t => context.read<LocaleCubit>().state;

  /// The profile as the server last sent it, for the unsaved-changes check.
  PayloadDto? get _me => context.read<AccountCubit>().state.me;

  Future<void> _uploadPhoto() async {
    final cubit = context.read<AccountCubit>();
    fp.PlatformFile? f;
    try {
      f = await fp.FilePicker.pickFile(type: fp.FileType.image);
    } catch (_) {
      return; // No picker on this platform.
    }
    if (f == null) return;
    await cubit.uploadPhoto(f.name, await f.readAsBytes());
  }

  bool get _dirty =>
      _me != null &&
      (_name.text.trim() != '${_me!['fullName'] ?? ''}' ||
          _job.text.trim() != '${_me!['jobTitle'] ?? ''}' ||
          _phone.text.trim() != '${_me!['phone'] ?? ''}');
  bool get _validName => _name.text.trim().length >= 2;
  bool get _canChange =>
      _cur.text.isNotEmpty && _new.text.length >= 8 && _conf.text == _new.text;

  Future<void> _changePassword() async {
    final ok = await context.read<AccountCubit>().changePassword(
      _cur.text,
      _new.text,
    );
    if (ok) {
      _cur.clear();
      _new.clear();
      _conf.clear();
    }
  }

  String _when(String? iso) =>
      formatTimestamp(iso, fallback: '-', isAr: t.isAr);

  Widget _chips(List<dynamic> items, String empty) => items.isEmpty
      ? Text(empty, style: flowText(Tk.tXs, color: Palette.muted))
      : Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          children: [
            for (final i in items) FlowBadge('$i', tone: Tone.neutral),
          ],
        );

  Widget _label(String s) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2),
    child: Text(
      s,
      style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
    ),
  );
}
