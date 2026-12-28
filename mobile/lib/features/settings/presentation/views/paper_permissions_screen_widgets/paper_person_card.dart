import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_view_dto.dart';

/// One person in the paper-rights list (#34): name and id, their
/// locations, and the rights summary the web table prints.
class PaperPersonCard extends StatelessWidget {
  const PaperPersonCard({super.key, required this.row, required this.onEdit});

  final PaperPersonRowDto row;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              row.person.fullName,
              style: flowText(Tk.tSm, w: FontWeight.w600),
            ),
            Text(
              row.person.publicId,
              textDirection: TextDirection.ltr,
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
            const SizedBox(height: Tk.s2),
            Text(
              '${t('paper.factories')}: ${row.factoriesLabel}',
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
            const SizedBox(height: Tk.s1),
            Text(
              '${t('paper.rights')}: ${row.summaryLabel}',
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
            const SizedBox(height: Tk.s2),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: OutlinedButton(
                onPressed: onEdit,
                child: Text(t('paper.edit')),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
