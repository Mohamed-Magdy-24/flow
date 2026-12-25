part of '../new_document_screen.dart';

class NewDocumentScreen extends StatelessWidget {
  const NewDocumentScreen({
    super.key,
    required this.types,
    required this.sites,
    this.canOnBehalf = false,
    this.ownerId,
    this.autosaveStore = const SecureDraftAutosaveStore(),
  });
  final bool canOnBehalf;
  final List<Map<String, dynamic>> types;
  final List<Map<String, dynamic>> sites;

  /// The signed-in account, so an autosaved form is only ever restored to
  /// the person who typed it.
  final String? ownerId;
  final DraftAutosaveStore autosaveStore;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => NewDocumentCubit(context.read<DocumentRepository>()),
    child: _NewDocumentForm(
      types: types,
      sites: sites,
      canOnBehalf: canOnBehalf,
      ownerId: ownerId,
      autosaveStore: autosaveStore,
    ),
  );
}
