import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_item_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_item_view.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// One archive record: details, its files and the live documents
/// linked to it. Upload/download/link/delete appear only with the
/// matching capability; the server enforces all of them.
class ArchiveItemScreen extends StatelessWidget {
  const ArchiveItemScreen({
    super.key,
    required this.id,
    required this.onOpenDoc,
    this.canUpload = false,
    this.canDelete = false,
  });

  final String id;
  final void Function(String id) onOpenDoc;
  final bool canUpload;
  final bool canDelete;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => ArchiveItemCubit(
      context.read<ArchiveRepository>(),
      context.read<NoticeCubit>(),
      id,
    ),
    child: ArchiveItemView(screen: this),
  );
}
