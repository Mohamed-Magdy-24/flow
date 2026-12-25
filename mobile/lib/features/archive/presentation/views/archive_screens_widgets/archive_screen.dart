part of '../archive_screens.dart';

class ArchiveScreen extends StatelessWidget {
  const ArchiveScreen({
    super.key,
    required this.crossSearch,
    required this.onOpenDoc,
    this.sites = const [],
    this.canUpload = false,
    this.canManage = false,
    this.canDelete = false,
  });
  final bool crossSearch;
  final void Function(String id) onOpenDoc;
  final List<Map<String, dynamic>> sites;
  final bool canUpload;
  final bool canManage;
  final bool canDelete;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => ArchiveListCubit(
      context.read<ArchiveRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: _ArchiveListView(screen: this),
  );
}
