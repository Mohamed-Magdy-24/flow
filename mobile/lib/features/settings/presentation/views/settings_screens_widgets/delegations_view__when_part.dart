part of '../settings_screens.dart';

extension _DelegationsViewParts1 on _DelegationsView {
  String _when(BuildContext context, String iso) =>
      formatTimestamp(iso, isAr: context.read<LocaleCubit>().state.isAr);

  Future<void> _create(BuildContext context) async {
    final cubit = context.read<DelegationsCubit>();
    final contacts = await cubit.contacts();
    if (contacts == null || !context.mounted) return;
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => _DelegationSheet(
        contacts: contacts,
        myId: screen.myId,
        myName: screen.myName,
      ),
    );
    if (ok == true) cubit.reload();
  }
}
