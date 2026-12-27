import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_list_pickers.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The list title, the location picker, and - on the document lists -
/// the search and filter controls. It rebuilds only when the view or
/// the filter values change.
class ShellListHeader extends StatelessWidget {
  const ShellListHeader({
    super.key,
    required this.strings,
    required this.searchController,
  });

  final Strings strings;
  final TextEditingController searchController;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        ShellCubit,
        ShellState,
        ({
          ShellView view,
          String status,
          String type,
          String sort,
          bool hasExtraFilters,
          PayloadDto? me,
          List<ShellDocumentTypeDto> types,
          String? activeSite,
        })
      >(
        selector: (state) => (
          view: state.view,
          status: state.status,
          type: state.type,
          sort: state.sort,
          hasExtraFilters: state.hasExtraFilters,
          me: state.me,
          types: state.types,
          activeSite: context.read<ShellCubit>().activeSite,
        ),
        builder: (context, slice) {
          final cubit = context.read<ShellCubit>();
          final account = ShellAccountDto.fromPayload(slice.me);
          final documentList =
              slice.view == ShellView.mine || slice.view == ShellView.all;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              PageIn(
                child: Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s4),
                  child: Text(
                    strings(slice.view.labelKey),
                    style: flowText(
                      Tk.tDisplay,
                      w: FontWeight.w600,
                      height: 1.15,
                      letter: -0.68,
                    ),
                  ),
                ),
              ),
              if (account.sites.length > 1 &&
                  (documentList || slice.view == ShellView.approvals))
                ShellSitePicker(
                  strings: strings,
                  account: account,
                  activeSite: slice.activeSite,
                ),
              if (documentList) ...[
                PageIn(
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: Tk.s3),
                    child: FlowField(
                      label: strings('search'),
                      controller: searchController,
                      rtlAware: true,
                      onSubmitted: cubit.search,
                    ),
                  ),
                ),
                ShellStatusTypePickers(
                  strings: strings,
                  status: slice.status,
                  type: slice.type,
                  types: slice.types,
                ),
                ShellSortPicker(strings: strings, sort: slice.sort),
                ShellMoreFiltersRow(
                  strings: strings,
                  hasExtraFilters: slice.hasExtraFilters,
                ),
              ],
            ],
          );
        },
      );
}
