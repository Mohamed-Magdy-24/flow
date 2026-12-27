import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_list_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_list_view.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The archive list, with its cubit. Upload, manage and delete appear
/// only with the matching capability; the server enforces all of them.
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
  final List<ArchiveSiteDto> sites;
  final bool canUpload;
  final bool canManage;
  final bool canDelete;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => ArchiveListCubit(
      context.read<ArchiveRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: ArchiveListView(screen: this),
  );
}
