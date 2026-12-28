import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/paper_permissions_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_view_dto.dart';

/// One tickable right in the editor.
class PaperGrantCheck extends StatelessWidget {
  const PaperGrantCheck({super.key, required this.option});

  final PaperGrantOptionDto option;

  @override
  Widget build(BuildContext context) => CheckboxListTile(
    dense: true,
    contentPadding: EdgeInsets.zero,
    title: Text(option.label, style: flowText(Tk.tSm)),
    value: option.checked,
    onChanged: (value) => context.read<PaperGrantDraftCubit>().toggle(
      option.grant,
      value == true,
    ),
  );
}

/// One location's group in the editor (#34): its own kinds, then each
/// route kind's destinations, as the web dialog groups them.
class PaperEditorGroup extends StatelessWidget {
  const PaperEditorGroup({super.key, required this.group});

  final PaperEditorGroupDto group;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s4),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(group.title, style: flowText(Tk.tSm, w: FontWeight.w600)),
        for (final option in group.siteOptions) PaperGrantCheck(option: option),
        for (final route in group.routeGroups) ...[
          const SizedBox(height: Tk.s2),
          Text(
            route.label,
            style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
          ),
          for (final option in route.options) PaperGrantCheck(option: option),
        ],
      ],
    ),
  );
}
