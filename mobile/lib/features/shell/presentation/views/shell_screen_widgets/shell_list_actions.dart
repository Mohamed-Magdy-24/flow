import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/messages/presentation/views/messages_screens.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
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
                  child: TextButton(
                    onPressed: cubit.markAllRead,
                    child: Text(strings('notifMarkAll')),
                  ),
                ),
            ],
          );
        },
      );

  static bool _hasUnread(ShellState state) {
    final items = state.items;
    return items is ResourceLoaded<List<PayloadDto>> &&
        items.data.any((note) => !note.hasValue('readAt'));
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
