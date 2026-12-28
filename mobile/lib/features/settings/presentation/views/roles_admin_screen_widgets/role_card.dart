import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/roles_admin_view_dto.dart';

/// One role in the catalogue: its name and code, the flags it
/// carries as stamps, bundle and holder counts, and its state.
class RoleCard extends StatelessWidget {
  const RoleCard({
    super.key,
    required this.strings,
    required this.row,
    required this.onEdit,
  });

  final Strings strings;
  final RoleRowDto row;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    row.name,
                    style: flowText(Tk.tMd, w: FontWeight.w600),
                  ),
                ),
                FlowBadge(
                  row.activeLabel,
                  tone: row.role.active ? Tone.success : Tone.neutral,
                ),
              ],
            ),
            const SizedBox(height: Tk.s1),
            Text(
              row.role.code,
              textDirection: TextDirection.ltr,
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
            if (row.badges.isNotEmpty) ...[
              const SizedBox(height: Tk.s2),
              Wrap(
                spacing: Tk.s1,
                runSpacing: Tk.s1,
                children: [for (final badge in row.badges) FlowBadge(badge)],
              ),
            ],
            const SizedBox(height: Tk.s2),
            Row(
              children: [
                Expanded(
                  child: Text(
                    row.countsLabel,
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
                TextButton(onPressed: onEdit, child: Text(t('common.edit'))),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
