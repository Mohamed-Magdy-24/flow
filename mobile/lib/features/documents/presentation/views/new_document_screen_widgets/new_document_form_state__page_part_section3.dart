part of '../new_document_screen.dart';

extension _NewDocumentFormStateParts4Section3 on _NewDocumentFormState {
  Widget _newDocumentFormStatePagePartSection3(
    BuildContext context,
    String Function(String) t,
  ) {
    return FlowCard(
      padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
      child: ActionTile(
        icon: LucideIcons.userPlus,
        label: _onBehalfId == null ? t('g.onBehalf') : '${t('g.onBehalf')} ✓',
        onTap: () async {
          final id = await pickPerson(context, title: t('g.onBehalf'));
          if (id != null && _isMounted) {
            _updateState(() => _onBehalfId = id);
          }
        },
      ),
    );
  }
}
