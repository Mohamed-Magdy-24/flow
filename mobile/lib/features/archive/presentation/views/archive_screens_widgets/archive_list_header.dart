import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens_widgets/archive_record_card.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_archive_screen.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The archive title, subtitle, search and the way to its filters and
/// the Navision mirror.
class ArchiveListHeader extends StatelessWidget {
  const ArchiveListHeader({
    super.key,
    required this.strings,
    required this.crossSearch,
    required this.queryController,
    required this.onSearch,
    required this.onToggleFilters,
  });

  final Strings strings;
  final bool crossSearch;
  final TextEditingController queryController;
  final VoidCallback onSearch;
  final VoidCallback onToggleFilters;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          t('archive.title'),
          style: flowText(
            Tk.tDisplay,
            w: FontWeight.w600,
            height: 1.15,
            letter: -0.68,
          ),
        ),
        const SizedBox(height: Tk.s2),
        Text(
          t('archive.subtitle'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s4),
        FlowField(
          label: t('searchPlain'),
          controller: queryController,
          rtlAware: true,
          hint: t(
            crossSearch
                ? 'archive.searchPlaceholderCross'
                : 'archive.searchPlaceholder',
          ),
          onSubmitted: (_) => onSearch(),
        ),
        // The extra filters stay folded away until asked for, the way
        // the documents list folds its own: spread out, they pushed the
        // records and the actions below the fold on a phone, so the
        // archive opened on a form instead of its papers.
        Padding(
          padding: const EdgeInsets.only(bottom: Tk.s4),
          child: Wrap(
            spacing: Tk.s2,
            runSpacing: Tk.s2,
            children: [
              OutlinedButton.icon(
                onPressed: onToggleFilters,
                icon: const Icon(LucideIcons.slidersHorizontal, size: 16),
                label: Text(t('documents.moreFilters')),
              ),
              OutlinedButton(
                onPressed: () => Navigator.of(context).push(
                  flowRoute<Object?>((_) => const NavisionArchiveScreen()),
                ),
                child: Text(t('archive.tabNavision')),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// The records, or the loading, failed and empty faces of the list.
class ArchiveListResults extends StatelessWidget {
  const ArchiveListResults({
    super.key,
    required this.strings,
    required this.state,
    required this.items,
    required this.queryEmpty,
  });

  final Strings strings;
  final ResourceState<ArchiveListDto> state;
  final List<ArchiveRecordDto> items;
  final bool queryEmpty;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    if (state is ResourceLoading<ArchiveListDto>) {
      return const FlowLoadingView(size: 64, inCard: true);
    }
    if (state case ResourceFailed<ArchiveListDto>(:final failure)) {
      return FlowCard(
        child: Text(
          failure.sentence(t),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      );
    }
    if (items.isEmpty) {
      return FlowEmpty(
        queryEmpty ? t('archive.empty') : t('archive.noResults'),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final record in items)
          ArchiveRecordCard(
            strings: t,
            record: record,
            onTap: () => context.pushNamed(
              FlowRoute.archiveItem.name,
              pathParameters: {'id': record.id},
            ),
          ),
      ],
    );
  }
}
