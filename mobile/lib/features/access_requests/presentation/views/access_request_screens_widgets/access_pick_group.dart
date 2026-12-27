import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_options_view_dto.dart';

/// One labelled group of choices in a request form.
class AccessPickGroup extends StatelessWidget {
  const AccessPickGroup({
    super.key,
    required this.label,
    required this.items,
    required this.picked,
    required this.onToggle,
    this.enabled = true,
    this.showEmptyDash = true,
  });

  final String label;
  final List<AccessOptionItemDto> items;
  final Set<String> picked;
  final bool enabled;
  final bool showEmptyDash;
  final void Function(String key, bool selected) onToggle;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Padding(
        padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2),
        child: Text(
          label,
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
      ),
      if (items.isEmpty && showEmptyDash)
        Text('-', style: flowText(Tk.tXs, color: Palette.subtle)),
      Wrap(
        spacing: Tk.s2,
        runSpacing: Tk.s2,
        children: [
          for (final item in items)
            FilterChip(
              label: Text(item.label),
              selected: picked.contains(item.key),
              onSelected: enabled ? (v) => onToggle(item.key, v) : null,
            ),
        ],
      ),
    ],
  );
}
