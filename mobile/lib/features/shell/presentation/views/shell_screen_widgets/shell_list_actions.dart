import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/messages/presentation/views/messages_screens.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/mark_all_read_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The actions above a list: announce, start a conversation, mark every
/// notification read - each only on the list it belongs to.
class ShellListActions extends StatelessWidget {
  const ShellListActions({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        ShellCubit,
        ShellState,
        ({ShellView view, bool canAnnounce, bool hasUnread})
      >(
        selector: (state) => (
          view: state.view,
          canAnnounce: state.account.capabilities.announce,
          hasUnread: _hasUnread(state),
        ),
        builder: (context, slice) {
          final cubit = context.read<ShellCubit>();
          final isNotes = slice.view == ShellView.notifications;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (isNotes && slice.canAnnounce)
                ShellListActionButton(
                  child: FilledButton.icon(
                    onPressed: () => announceSheet(context),
                    icon: const Icon(LucideIcons.megaphone, size: 16),
                    label: Text(strings('g.announce')),
                  ),
                ),
              if (slice.view == ShellView.messages)
                ShellListActionButton(
                  child: FilledButton(
                    onPressed: () =>
                        startConversation(context, onDone: cubit.reload),
                    child: Text(strings('newConv')),
                  ),
                ),
              if (isNotes && slice.hasUnread)
                ShellListActionButton(
                  child: MarkAllReadButton(
                    label: strings('notifMarkAll'),
                    onMarkAll: cubit.markAllRead,
                  ),
                ),
            ],
          );
        },
      );

  static bool _hasUnread(ShellState state) {
    final items = state.items;
    return items is ResourceLoaded<List<ShellListItemDto>> &&
        items.data.any((item) => item.unread);
  }
}

/// One list action, left-aligned with the list's own spacing.
class ShellListActionButton extends StatelessWidget {
  const ShellListActionButton({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => PageIn(
    child: Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: Align(alignment: AlignmentDirectional.centerStart, child: child),
    ),
  );
}

/// Mark-all with in-place confirmation (#33): once the server accepts,
/// a check settles beside the same label where the button was, instead
/// of the action vanishing without a word. The list refresh that
/// follows removes it when nothing is unread any more.
class MarkAllReadButton extends StatelessWidget {
  const MarkAllReadButton({
    super.key,
    required this.label,
    required this.onMarkAll,
  });

  final String label;
  final Future<void> Function() onMarkAll;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => MarkAllReadCubit(onMarkAll),
    child: MarkAllReadButtonBody(label: label),
  );
}

/// The button itself; busy/confirmed live in [MarkAllReadCubit].
class MarkAllReadButtonBody extends StatelessWidget {
  const MarkAllReadButtonBody({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<MarkAllReadCubit, MarkAllReadState, MarkAllReadState>(
        selector: (state) => state,
        builder: (context, state) => state.confirmed
            ? Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: Tk.s3,
                  vertical: Tk.s2,
                ),
                child: InPlaceConfirmation(label: label),
              )
            : TextButton(
                onPressed: state.busy
                    ? null
                    : context.read<MarkAllReadCubit>().press,
                child: Text(label),
              ),
      );
}
