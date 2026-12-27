import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_view.dart';

/// One document: status, where it is now, custody (tracking
/// accounts only) and the actions the server allows. Where the
/// paper is on its own cycle, drawn as the same strip the list
/// cards carry.
class DocumentScreen extends StatelessWidget {
  const DocumentScreen({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => DocumentCubit(
      context.read<DocumentRepository>(),
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
      id,
    ),
    child: const DocumentView(),
  );
}
