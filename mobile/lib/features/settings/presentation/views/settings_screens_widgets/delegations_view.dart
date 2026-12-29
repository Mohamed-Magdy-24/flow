import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/entities/delegation.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/delegations_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/delegation_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/delegation_sheet.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// The delegations page: who approves for whom, and when. A manager
/// creates one; anyone else asks for one.
class DelegationsView extends StatelessWidget {
  const DelegationsView({
    super.key,
    required this.myId,
    required this.myName,
    required this.canManage,
  });

  final String? myId;
  final String myName;
  final bool canManage;

  Future<void> _create(BuildContext context) async {
    final cubit = context.read<DelegationsCubit>();
    final contacts = await cubit.contacts();
    if (contacts == null || !context.mounted) return;
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) =>
          DelegationSheet(contacts: contacts, myId: myId, myName: myName),
    );
    if (ok == true) cubit.reload();
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final cubit = context.read<DelegationsCubit>();
    return Scaffold(
      appBar: adminBar(strings, context),
      body:
          BlocSelector<
            DelegationsCubit,
            ResourceState<List<Delegation>>,
            ResourceState<List<Delegation>>
          >(
            selector: (state) => state,
            builder: (context, state) {
              final delegations = state is ResourceLoaded<List<Delegation>>
                  ? DelegationDto.listFromDelegations(
                      state.data,
                      now: DateTime.now(),
                      strings: strings,
                    )
                  : const <DelegationDto>[];
              return ListView(
                padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
                children: [
                  DelegationsIntro(strings: strings),
                  DelegationsAction(
                    strings: strings,
                    canManage: canManage,
                    onCreate: () => _create(context),
                    onRequest: () => delegationRequest(context),
                  ),
                  if (state is ResourceLoading<List<Delegation>>)
                    FlowLoadingView(size: 64, inCard: true)
                  else if (state is ResourceFailed<List<Delegation>>)
                    FlowFailed(
                      message: state.failure.sentence(strings),
                      onRetry: () => context.read<DelegationsCubit>().reload(),
                      retryLabel: strings('retry'),
                    ),
                  for (final delegation in delegations)
                    DelegationCard(
                      strings: strings,
                      delegation: delegation,
                      onDelete: () => cubit.delete(delegation.id),
                    ),
                ],
              );
            },
          ),
    );
  }
}

/// The page title and its one-line explanation.
class DelegationsIntro extends StatelessWidget {
  const DelegationsIntro({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        strings('delegation.title'),
        style: flowText(
          Tk.tDisplay,
          w: FontWeight.w600,
          height: 1.15,
          letter: -0.68,
        ),
      ),
      const SizedBox(height: Tk.s2),
      Text(
        strings('delegation.subtitle'),
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
      const SizedBox(height: Tk.s4),
    ],
  );
}

/// Create a delegation, or ask for one when this account cannot manage them.
class DelegationsAction extends StatelessWidget {
  const DelegationsAction({
    super.key,
    required this.strings,
    required this.canManage,
    required this.onCreate,
    required this.onRequest,
  });

  final Strings strings;
  final bool canManage;
  final VoidCallback onCreate;
  final VoidCallback onRequest;

  @override
  Widget build(BuildContext context) => Align(
    alignment: AlignmentDirectional.centerStart,
    child: canManage
        ? FilledButton(
            onPressed: onCreate,
            child: Text(strings('delegation.new')),
          )
        : FilledButton.icon(
            onPressed: onRequest,
            icon: const Icon(LucideIcons.userCheck, size: 16),
            label: Text(strings('g.requestDelegation')),
          ),
  );
}
