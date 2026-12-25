part of '../archive_screens.dart';

/// Bulk import: one archive (zip) of legacy files with the factory, type code and date the web form asks for.
class _BulkSheet extends StatelessWidget {
  const _BulkSheet({required this.sites});
  final List<Map<String, dynamic>> sites;
  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => BulkArchiveCubit(
      context.read<ArchiveRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: _BulkForm(sites: sites),
  );
}
