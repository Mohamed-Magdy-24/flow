import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_view_dto.dart';
import 'package:material_ui/material_ui.dart';

/// The Navision source picker.
class NavisionSourcePicker extends StatelessWidget {
  const NavisionSourcePicker({
    super.key,
    required this.strings,
    required this.sources,
    required this.selected,
    required this.onChanged,
  });

  final Strings strings;
  final List<NavisionSourceDto> sources;
  final NavisionSourceDto? selected;
  final ValueChanged<NavisionSourceDto?> onChanged;

  @override
  Widget build(BuildContext context) => DropdownButton<NavisionSourceDto>(
    isExpanded: true,
    value: selected,
    hint: Text(strings('archive.navSource')),
    items: [
      for (final source in sources)
        DropdownMenuItem(
          value: source,
          child: Text(source.label(strings), overflow: TextOverflow.ellipsis),
        ),
    ],
    onChanged: onChanged,
  );
}

/// The day-range buttons above the Navision papers.
class NavisionDateFilters extends StatelessWidget {
  const NavisionDateFilters({
    super.key,
    required this.strings,
    required this.from,
    required this.to,
    required this.onPickDate,
  });

  final Strings strings;
  final String? from;
  final String? to;
  final void Function(bool isFrom) onPickDate;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: Tk.s2,
    children: [
      OutlinedButton(
        onPressed: () => onPickDate(true),
        child: Text(
          '${strings('archive.dateFrom')}${from == null ? '' : ' $from'}',
        ),
      ),
      OutlinedButton(
        onPressed: () => onPickDate(false),
        child: Text('${strings('archive.dateTo')}${to == null ? '' : ' $to'}'),
      ),
    ],
  );
}

/// One paper read live from Navision.
class NavisionPaperCard extends StatelessWidget {
  const NavisionPaperCard({super.key, required this.paper});

  final NavisionPaperDto paper;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s3),
    child: FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  paper.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
              FlowBadge(paper.type, tone: Tone.neutral),
            ],
          ),
          const SizedBox(height: Tk.s1),
          Text(
            paper.metaLine,
            textDirection: TextDirection.ltr,
            style: flowText(Tk.tXs, color: Palette.subtle),
          ),
        ],
      ),
    ),
  );
}
