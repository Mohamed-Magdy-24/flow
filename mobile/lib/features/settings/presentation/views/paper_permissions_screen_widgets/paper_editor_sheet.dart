import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/paper_permissions_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/paper_permissions_screen_widgets/paper_editor_group.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_sheet.dart';

/// Edit one person's paper rights (#34), the web dialog as a sheet:
/// a group per location they belong to, kinds ticked there, route
/// kinds ticked per destination. Saving replaces the whole set.
class PaperEditorSheet extends StatelessWidget {
  const PaperEditorSheet({
    super.key,
    required this.person,
    required this.overview,
    required this.cubit,
  });

  final PaperPersonDto person;
  final PaperPermissionsOverviewDto overview;
  final PaperPermissionsCubit cubit;

  Future<void> _save(BuildContext context) async {
    final draft = context.read<PaperGrantDraftCubit>();
    final navigator = Navigator.of(context);
    if (await cubit.save(person.id, draft.grants)) navigator.pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return BlocProvider(
      create: (_) => PaperGrantDraftCubit(person.grants),
      child:
          BlocSelector<
            PaperGrantDraftCubit,
            Map<String, PaperGrantDto>,
            PaperEditorViewDto
          >(
            selector: (ticked) => PaperEditorViewDto.fromDraft(
              person: person,
              overview: overview,
              tickedKeys: ticked.keys.toSet(),
              strings: t,
            ),
            builder: (context, view) => AdminSheetLayout(
              title: view.title,
              children: [
                const SizedBox(height: Tk.s2),
                Text(
                  t('paper.hint'),
                  style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                ),
                if (!view.hasFactories)
                  Padding(
                    padding: const EdgeInsets.only(top: Tk.s3),
                    child: Text(
                      t('paper.noFactory'),
                      style: flowText(Tk.tSm, color: Palette.muted),
                    ),
                  ),
                for (final group in view.groups) PaperEditorGroup(group: group),
                const SizedBox(height: Tk.s4),
                AdminSheetActions(
                  cancelLabel: t('common.cancel'),
                  saveLabel: t('common.save'),
                  onCancel: () => Navigator.of(context).pop(false),
                  onSave: () => _save(context),
                ),
              ],
            ),
          ),
    );
  }
}
