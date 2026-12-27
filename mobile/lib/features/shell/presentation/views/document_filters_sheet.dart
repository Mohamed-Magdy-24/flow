import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet_widgets/filters_sheet.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The document filter sheet: the same set the web list offers -
/// creation days, amount range, creator, current handler, factory -
/// and the saved filters, own and shared.
Future<void> documentFiltersSheet(BuildContext context) async {
  final cubit = context.read<ShellCubit>();
  await cubit.loadFilterSheet();
  if (!context.mounted) return;
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Palette.surface,
    builder: (_) =>
        BlocProvider.value(value: cubit, child: const DocumentFiltersSheet()),
  );
}
