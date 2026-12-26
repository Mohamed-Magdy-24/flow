part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section11 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection11(
    BuildContext context,
    String Function(String) t,
  ) {
    return FlowCard(
      child: ActionTile(
        icon: LucideIcons.workflow,
        label: t('canvas.cycles'),
        onTap: () => context.pushNamed(
          FlowRoute.cycleBoard.name,
          extra: CycleBoardArgs(
            typeCode: _code.text,
            title: '${_code.text} · ${t.isAr ? _nameAr.text : _nameEn.text}',
          ),
        ),
      ),
    );
  }
}
