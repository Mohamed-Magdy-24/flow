import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_extras_cubit.dart';

/// The cadence picker and its make button: one recurring rule (#54)
/// for this paper at the chosen cadence.
class PaperRecurringPicker extends StatelessWidget {
  const PaperRecurringPicker({super.key, required this.t});

  final Strings t;

  @override
  Widget build(BuildContext context) {
    return BlocSelector<PaperExtrasCubit, PaperExtrasState, (String, bool)>(
      selector: (state) => (state.cadence, state.busy),
      builder: (context, picked) {
        final (cadence, busy) = picked;
        final cubit = context.read<PaperExtrasCubit>();
        return Row(
          children: [
            Expanded(
              child: DropdownButtonFormField<String>(
                initialValue: cadence,
                decoration: InputDecoration(labelText: t('extrasRecurring')),
                items: [
                  for (final option in const [
                    'weekly',
                    'monthly',
                    'quarterly',
                    'yearly',
                  ])
                    DropdownMenuItem(
                      value: option,
                      child: Text(
                        t(
                          'extrasCadence${option[0].toUpperCase()}${option.substring(1)}',
                        ),
                      ),
                    ),
                ],
                onChanged: cubit.setCadence,
              ),
            ),
            const SizedBox(width: Tk.s3),
            OutlinedButton.icon(
              onPressed: busy ? null : cubit.createRecurring,
              icon: const Icon(Icons.repeat, size: 16),
              label: Text(t('extrasRecurringMake')),
            ),
          ],
        );
      },
    );
  }
}
