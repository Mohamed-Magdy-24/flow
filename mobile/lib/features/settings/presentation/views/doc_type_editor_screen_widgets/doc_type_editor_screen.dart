part of '../doc_type_editor_screen.dart';

/// The full document-type editor, same rules as the web page: identity, who creates it, the approval cycle and the form fields.
/// Saving an existing type sends the whole definition; the server keeps the running cycle for documents already in review (workflow versioning).
class DocTypeEditorScreen extends StatelessWidget {
  const DocTypeEditorScreen({super.key, this.typeId});
  final String? typeId;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => DocTypeEditorCubit(
      context.read<AdminRepository>(),
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
      typeId,
    ),
    child: _DocTypeEditorForm(typeId: typeId),
  );
}
