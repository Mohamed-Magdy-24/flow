import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/doc_type_editor_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_form.dart';

/// The full document-type editor, same rules as the web page: identity, who
/// creates it, the approval cycle and the form fields. Saving an existing
/// type sends the whole definition; the server keeps the running cycle for
/// documents already in review (workflow versioning).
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
    child: DocTypeEditorForm(typeId: typeId),
  );
}
