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
        Text(
          t('archive.tabNavision'),
          style: flowText(
            Tk.tDisplay,
            w: FontWeight.w600,
            height: 1.15,
            letter: -0.68,
          ),
        ),
        const SizedBox(height: Tk.s2),
        Text(
          t('archive.navHint'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s4),
        if (sources.isEmpty && loaded)
          FlowEmpty(t('archive.navNoSources'))
        else if (sources.isEmpty)
          const FlowLoadingView(size: 64, inCard: true)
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
