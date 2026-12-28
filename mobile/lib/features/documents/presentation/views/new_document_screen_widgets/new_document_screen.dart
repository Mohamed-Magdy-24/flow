import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/features/documents/data/draft_autosave_store.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/new_document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_form.dart';

/// New document form. The types, locations and fields all come from
/// the server, so the same permissions and location rules apply as
/// on the web.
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
  final List<DocumentTypeDto> types;
  final List<DocumentSiteDto> sites;

  /// The signed-in account, so an autosaved form is only ever
  /// restored to the person who typed it.
  final String? ownerId;
  final DraftAutosaveStore autosaveStore;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => NewDocumentCubit(context.read<DocumentRepository>()),
    child: NewDocumentForm(
      types: types,
      sites: sites,
      canOnBehalf: canOnBehalf,
      ownerId: ownerId,
      autosaveStore: autosaveStore,
    ),
  );
}
