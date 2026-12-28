import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_item_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_item_actions.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_item_cards.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_item_screen.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_linked_docs_card.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// One archive record page: details, files and linked documents, or
/// its loading and failed faces.
class ArchiveItemView extends StatelessWidget {
  const ArchiveItemView({super.key, required this.screen});

  final ArchiveItemScreen screen;

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final actions = ArchiveItemActions(context);
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: strings.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: strings('back'),
          onPressed: () => FlowPop.safePop<Object?>(context),
        ),
        actions: [
          if (screen.canDelete)
            RoundIconButton(
              icon: LucideIcons.trash2,
              tooltip: strings('delete'),
              onPressed: actions.delete,
            ),
        ],
      ),
      body:
          BlocSelector<
            ArchiveItemCubit,
            ResourceState<ArchiveItemDto>,
            ResourceState<ArchiveItemDto>
          >(
            selector: (state) => state,
            builder: (context, state) => switch (state) {
              ResourceLoading<ArchiveItemDto>() => const Padding(
                padding: EdgeInsets.all(Tk.s4),
                child: FlowLoadingView(size: 64, inCard: true),
              ),
              ResourceFailed<ArchiveItemDto>(:final failure) => FlowErrorView(
                message: failure.sentence(strings),
              ),
              ResourceLoaded<ArchiveItemDto>(:final data) => ArchiveItemBody(
                strings: strings,
                item: data,
                canUpload: screen.canUpload,
                onOpenDoc: screen.onOpenDoc,
                actions: actions,
              ),
            },
          ),
    );
  }
}

/// The loaded record: title, details, files and linked documents.
class ArchiveItemBody extends StatelessWidget {
  const ArchiveItemBody({
    super.key,
    required this.strings,
    required this.item,
    required this.canUpload,
    required this.onOpenDoc,
    required this.actions,
  });

  final Strings strings;
  final ArchiveItemDto item;
  final bool canUpload;
  final void Function(String id) onOpenDoc;
  final ArchiveItemActions actions;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<ArchiveItemCubit>();
    return ListView(
      padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
      children: [
        Text(
          item.title,
          style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2),
        ),
        const SizedBox(height: Tk.s4),
        ArchiveItemDetailsCard(strings: strings, item: item),
        const SizedBox(height: Tk.s3),
        ArchiveFilesCard(
          strings: strings,
          files: item.files,
          canUpload: canUpload,
          onUpload: actions.upload,
          onDownload: actions.download,
        ),
        const SizedBox(height: Tk.s3),
        ArchiveLinkedDocsCard(
          strings: strings,
          links: item.links,
          canUpload: canUpload,
          onLink: actions.link,
          onOpenDoc: onOpenDoc,
          onUnlink: cubit.unlink,
        ),
      ],
    );
  }
}
