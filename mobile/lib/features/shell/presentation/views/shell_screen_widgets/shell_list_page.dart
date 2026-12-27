import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/bulk_approve_bar.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_list_actions.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_list_header.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_list_items.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// One shell list page: header, actions and rows in a single scroll
/// view, or its loading and failed faces. The header and actions carry
/// their own selectors; this one watches the view and the rows.
class ShellListPage extends StatelessWidget {
  const ShellListPage({
    super.key,
    required this.strings,
    required this.searchController,
    required this.onOpenDoc,
    required this.onOpenNote,
    required this.onOpenConversation,
  });

  final Strings strings;
  final TextEditingController searchController;
  final void Function(String id) onOpenDoc;
  final void Function(ShellNotificationDto note) onOpenNote;
  final void Function(ShellConversationDto conversation) onOpenConversation;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        ShellCubit,
        ShellState,
        ({ShellView view, ResourceState<List<PayloadDto>> items})
      >(
        selector: (state) => (view: state.view, items: state.items),
        builder: (context, slice) => switch (slice.items) {
          ResourceLoading<List<PayloadDto>>() => const ShellListLoading(),
          ResourceFailed<List<PayloadDto>>(:final failure) => ShellListFailed(
            strings: strings,
            message: failure.sentence(strings),
          ),
          ResourceLoaded<List<PayloadDto>>(:final data) => ShellListLoaded(
            strings: strings,
            view: slice.view,
            rows: data,
            searchController: searchController,
            onOpenDoc: onOpenDoc,
            onOpenNote: onOpenNote,
            onOpenConversation: onOpenConversation,
          ),
        },
      );
}

/// The loaded list: header, actions and rows in one scroll view.
class ShellListLoaded extends StatefulWidget {
  const ShellListLoaded({
    super.key,
    required this.strings,
    required this.view,
    required this.rows,
    required this.searchController,
    required this.onOpenDoc,
    required this.onOpenNote,
    required this.onOpenConversation,
  });

  final Strings strings;
  final ShellView view;
  final List<PayloadDto> rows;
  final TextEditingController searchController;
  final void Function(String id) onOpenDoc;
  final void Function(ShellNotificationDto note) onOpenNote;
  final void Function(ShellConversationDto conversation) onOpenConversation;

  @override
  State<ShellListLoaded> createState() => _ShellListLoadedState();
}

class _ShellListLoadedState extends State<ShellListLoaded> {
  final Set<String> _picked = {};

  @override
  Widget build(BuildContext context) {
    final strings = widget.strings;
    final view = widget.view;
    final rows = widget.rows;
    final searchController = widget.searchController;
    final onOpenDoc = widget.onOpenDoc;
    final onOpenNote = widget.onOpenNote;
    final onOpenConversation = widget.onOpenConversation;
    final cubit = context.read<ShellCubit>();
    return FlowRefreshIndicator(
      onRefresh: cubit.reload,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(
          context.pagePad,
          Tk.s5,
          context.pagePad,
          Tk.s8,
        ),
        children: [
          ShellListHeader(strings: strings, searchController: searchController),
          ShellListActions(strings: strings),
          if (view == ShellView.approvals)
            BulkApproveBar(
              strings: strings,
              selected: [
                for (final row in rows)
                  if (_picked.contains(row.stringOr('id'))) row,
              ],
              onDone: () {
                setState(_picked.clear);
                cubit.reload();
              },
            ),
          if (rows.isEmpty)
            PageIn(child: FlowEmpty(strings(_emptyKey)))
          else
            for (final row in rows)
              if (view == ShellView.approvals)
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Checkbox(
                      value: _picked.contains(row.stringOr('id')),
                      onChanged: (checked) => setState(() {
                        if (checked ?? false) {
                          _picked.add(row.stringOr('id'));
                        } else {
                          _picked.remove(row.stringOr('id'));
                        }
                      }),
                    ),
                    Expanded(
                      child: ShellListRow(
                        strings: strings,
                        view: view,
                        row: row,
                        onOpenDoc: onOpenDoc,
                        onOpenNote: onOpenNote,
                        onOpenConversation: onOpenConversation,
                      ),
                    ),
                  ],
                )
              else
                ShellListRow(
                  strings: strings,
                  view: view,
                  row: row,
                  onOpenDoc: onOpenDoc,
                  onOpenNote: onOpenNote,
                  onOpenConversation: onOpenConversation,
                ),
        ],
      ),
    );
  }

  String get _emptyKey => switch (widget.view) {
    ShellView.notifications => 'notifEmpty',
    ShellView.messages => 'inboxEmpty',
    _ => 'empty',
  };
}
