import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_canvas_extras_dto.dart';

/// The canvas templates gallery (#1): named starting points offered
/// only when every role they name exists in this catalogue. Picking
/// one lands its board unsaved for review, as on the web.
class CycleTemplateGallery extends StatelessWidget {
  const CycleTemplateGallery({
    super.key,
    required this.strings,
    required this.catalogueRoles,
    required this.enabled,
    required this.onPick,
  });

  final Strings strings;
  final List<String> catalogueRoles;
  final bool enabled;
  final ValueChanged<CycleTemplateDto> onPick;

  @override
  Widget build(BuildContext context) {
    final templates = CycleTemplateDto.available(catalogueRoles);
    if (templates.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings('canvasTemplates'),
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
        const SizedBox(height: Tk.s1),
        Text(
          strings('canvasTemplatesHint'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s3),
        Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          children: [
            for (final template in templates)
              OutlinedButton(
                onPressed: enabled ? () => onPick(template) : null,
                child: Text(strings(template.nameKey)),
              ),
          ],
        ),
        const SizedBox(height: Tk.s4),
      ],
    );
  }
}
