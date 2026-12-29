import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_archive_screen_widgets/navision_paper_card.dart';
import 'package:material_ui/material_ui.dart';

/// The Navision archive page: source, search, days and papers.
class NavisionArchiveBody extends StatelessWidget {
  const NavisionArchiveBody({
    super.key,
    required this.strings,
    required this.sources,
    required this.selected,
    required this.papers,
    required this.loaded,
    required this.truncated,
    required this.from,
    required this.to,
    required this.queryController,
    required this.typeController,
    required this.onSourceChanged,
    required this.onSearch,
    required this.onPickDate,
  });

  final Strings strings;
  final List<NavisionSourceDto> sources;
  final NavisionSourceDto? selected;
  final List<NavisionPaperDto> papers;
  final bool loaded;
  final bool truncated;
  final String? from;
  final String? to;
  final TextEditingController queryController;
  final TextEditingController typeController;
  final ValueChanged<NavisionSourceDto?> onSourceChanged;
  final VoidCallback onSearch;
  final void Function(bool isFrom) onPickDate;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return ListView(
      padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
      children: [
        NavisionArchiveIntro(strings: t),
        if (sources.isEmpty)
          NavisionArchiveEmptyFace(strings: t, loaded: loaded)
        else ...[
          NavisionSourcePicker(
            strings: t,
            sources: sources,
            selected: selected,
            onChanged: onSourceChanged,
          ),
          FlowField(
            label: t('searchPlain'),
            controller: queryController,
            rtlAware: true,
            onSubmitted: (_) => onSearch(),
          ),
          FlowField(
            label: t('archive.navType'),
            controller: typeController,
            rtlAware: true,
            onSubmitted: (_) => onSearch(),
          ),
          NavisionDateFilters(
            strings: t,
            from: from,
            to: to,
            onPickDate: onPickDate,
          ),
          const SizedBox(height: Tk.s4),
          if (truncated)
            Padding(
              padding: const EdgeInsets.only(bottom: Tk.s3),
              child: Text(
                t('archive.navTruncated'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
          if (loaded && papers.isEmpty)
            FlowEmpty(t('archive.navEmpty'))
          else
            for (final paper in papers) NavisionPaperCard(paper: paper),
        ],
      ],
    );
  }
}

/// The page title and its one-line hint.
class NavisionArchiveIntro extends StatelessWidget {
  const NavisionArchiveIntro({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        strings('archive.tabNavision'),
        style: flowText(
          Tk.tDisplay,
          w: FontWeight.w600,
          height: 1.15,
          letter: -0.68,
        ),
      ),
      const SizedBox(height: Tk.s2),
      Text(
        strings('archive.navHint'),
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
      const SizedBox(height: Tk.s4),
    ],
  );
}

/// What the page shows before there is a source to read: nothing yet, or the
/// loader while the list is still on its way.
class NavisionArchiveEmptyFace extends StatelessWidget {
  const NavisionArchiveEmptyFace({
    super.key,
    required this.strings,
    required this.loaded,
  });

  final Strings strings;
  final bool loaded;

  @override
  Widget build(BuildContext context) => loaded
      ? FlowEmpty(strings('archive.navNoSources'))
      : const FlowLoadingView(size: 64, inCard: true);
}
