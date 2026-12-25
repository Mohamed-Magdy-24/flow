part of '../archive_screens.dart';

/// One archive record: details, its files and the live documents linked to it. Upload/download/link/delete appear only with the matching capability; the server enforces all of them.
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
    child: _ArchiveItemView(screen: this),
  );
}
