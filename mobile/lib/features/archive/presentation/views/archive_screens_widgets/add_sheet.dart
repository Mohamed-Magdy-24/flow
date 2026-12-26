part of '../archive_screens.dart';

/// New archive record: factory, type code, title, optional reference and date, notes.
class _AddSheet extends StatelessWidget {
  const _AddSheet({required this.sites});
  final List<PayloadDto> sites;
  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => AddArchiveCubit(
      context.read<ArchiveRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: _AddForm(sites: sites),
  );
}
