part of '../new_document_screen.dart';

class _NewDocumentForm extends StatefulWidget {
  const _NewDocumentForm({
    required this.types,
    required this.sites,
    required this.canOnBehalf,
    required this.ownerId,
    required this.autosaveStore,
  });
  final bool canOnBehalf;
  final List<Map<String, dynamic>> types;
  final List<Map<String, dynamic>> sites;
  final String? ownerId;
  final DraftAutosaveStore autosaveStore;
  @override
  State<_NewDocumentForm> createState() => _NewDocumentFormState();
}
