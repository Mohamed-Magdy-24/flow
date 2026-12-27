import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';

/// Who may create this type, as role checkboxes. The web lays these out as
/// a grid - three columns above 900px, two below - so at phone width it is
/// two columns, not one per row.
class CreatorRolesGrid extends StatelessWidget {
  const CreatorRolesGrid({
    super.key,
    required this.strings,
    required this.draft,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      // One column on a foldable, two on a phone, three on a tablet.
      final columns = (box.maxWidth / 220).floor().clamp(1, 3);
      final columnWidth = (box.maxWidth - Tk.s2 * (columns - 1)) / columns;
      return Wrap(
        spacing: Tk.s2,
        children: [
          for (final role in draft.roles)
            SizedBox(
              width: columnWidth,
              child: Material(
                type: MaterialType.transparency,
                child: CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  dense: true,
                  // The tick sits against the row's right edge, as it does
                  // on the web; in RTL that is the leading edge, so this
                  // stays `leading`.
                  controlAffinity: ListTileControlAffinity.leading,
                  title: Text(
                    strings('roles.$role'),
                    style: flowText(Tk.tSm),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  value: draft.creatorRoles.contains(role),
                  onChanged: (selected) {
                    if (selected == true) {
                      draft.creatorRoles.add(role);
                    } else {
                      draft.creatorRoles.remove(role);
                    }
                    onChanged();
                  },
                ),
              ),
            ),
        ],
      );
    },
  );
}
