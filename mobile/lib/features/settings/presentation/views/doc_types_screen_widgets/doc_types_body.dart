import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/doc_types_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_types_screen_widgets/doc_type_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// The document types list: title, new-type button, then one card per type.
class DocTypesBody extends StatelessWidget {
  const DocTypesBody({
    super.key,
    required this.strings,
    required this.onOpenEditor,
  });

  final Strings strings;
  final ValueChanged<String?> onOpenEditor;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        DocTypesCubit,
        ResourceState<List<DocTypeSummaryDto>>,
        ResourceState<List<DocTypeSummaryDto>>
      >(
        selector: (state) => state,
        builder: (context, state) {
          final items = state is ResourceLoaded<List<DocTypeSummaryDto>>
              ? state.data
              : const <DocTypeSummaryDto>[];
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              adminPageTitle(
                strings,
                strings('docadmin.title'),
                strings('docadmin.subtitle'),
              ),
              const SizedBox(height: Tk.s4),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s4),
                  child: FilledButton(
                    onPressed: () => onOpenEditor(null),
                    child: Text(strings('docadmin.new')),
                  ),
                ),
              ),
              if (state is ResourceLoading<List<DocTypeSummaryDto>>)
                const FlowLoadingView(size: 64, inCard: true)
              else if (state is ResourceFailed<List<DocTypeSummaryDto>>)
                FlowFailed(
                  message: failureText(strings, state.failure),
                  onRetry: () => context.read<DocTypesCubit>().reload(),
                  retryLabel: strings('retry'),
                ),
              for (final type in items)
                DocTypeCard(
                  strings: strings,
                  type: type,
                  onTap: () => onOpenEditor(type.id),
                ),
            ],
          );
        },
      );
}
