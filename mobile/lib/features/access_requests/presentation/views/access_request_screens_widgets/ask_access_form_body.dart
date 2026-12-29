import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/ask_access_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_options_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/access_badges.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/access_pick_group.dart';

/// Reason field, the four pick groups and the actions.
class AskAccessFormBody extends StatelessWidget {
  const AskAccessFormBody({
    super.key,
    required this.strings,
    required this.dto,
    required this.reasonController,
    required this.roles,
    required this.types,
    required this.sites,
    required this.caps,
    required this.sending,
    required this.valid,
    required this.chosen,
    required this.onReasonChanged,
    required this.onToggle,
    required this.onSend,
  });

  final Strings strings;
  final AskFormViewDto dto;
  final TextEditingController reasonController;
  final Set<String> roles;
  final Set<String> types;
  final Set<String> sites;
  final Set<String> caps;
  final bool sending;
  final bool valid;
  final int chosen;
  final VoidCallback onReasonChanged;
  final void Function(Set<String> picked, String key, bool selected) onToggle;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        strings('req.requestTitle'),
        style: flowText(Tk.tLg, w: FontWeight.w600),
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('req.reason'),
        required: true,
        controller: reasonController,
        hint: strings('req.reasonHint'),
        rtlAware: true,
        onChanged: (_) => onReasonChanged(),
      ),
      AccessPickGroup(
        label: strings('req.roles'),
        items: dto.roleItems,
        picked: roles,
        enabled: !sending,
        onToggle: (k, v) => onToggle(roles, k, v),
      ),
      AccessPickGroup(
        label: strings('req.types'),
        items: dto.typeItems,
        picked: types,
        enabled: !sending,
        onToggle: (k, v) => onToggle(types, k, v),
      ),
      AccessPickGroup(
        label: strings('req.sites'),
        items: dto.siteItems,
        picked: sites,
        enabled: !sending,
        onToggle: (k, v) => onToggle(sites, k, v),
      ),
      AccessPickGroup(
        label: strings('req.caps'),
        items: dto.capabilityItems,
        picked: caps,
        enabled: !sending,
        onToggle: (k, v) => onToggle(caps, k, v),
      ),
      if (chosen == 0)
        Padding(
          padding: const EdgeInsets.only(top: Tk.s2),
          child: Text(
            strings('req.nothingChosen'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
        ),
      const SizedBox(height: Tk.s4),
      AskAccessActions(
        strings: strings,
        sending: sending,
        valid: valid,
        onSend: onSend,
      ),
    ],
  );
}

/// Cancel and send; send waits for a valid form and an idle cubit.
class AskAccessActions extends StatelessWidget {
  const AskAccessActions({
    super.key,
    required this.strings,
    required this.sending,
    required this.valid,
    required this.onSend,
  });

  final Strings strings;
  final bool sending;
  final bool valid;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.spaceBetween,
    spacing: Tk.s2,
    runSpacing: Tk.s2,
    children: [
      TextButton(
        onPressed: sending
            ? null
            : () => FlowPop.safePop<Object?>(context, false),
        child: Text(strings('cancel')),
      ),
      BlocSelector<AskAccessCubit, bool, bool>(
        selector: (state) => state,
        builder: (context, busy) => FilledButton(
          onPressed: valid && !sending && !busy ? onSend : null,
          child: Text(strings('req.send')),
        ),
      ),
    ],
  );
}

/// The send confirmation: the reason and everything asked for.
class ConfirmAskDialog extends StatelessWidget {
  const ConfirmAskDialog({
    super.key,
    required this.strings,
    required this.reason,
    required this.labels,
  });

  final Strings strings;
  final String reason;
  final List<String> labels;

  @override
  Widget build(BuildContext context) => AlertDialog(
    backgroundColor: Palette.surface,
    title: Text(
      strings('req.send'),
      style: flowText(Tk.tLg, w: FontWeight.w600),
    ),
    content: SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            reason,
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s2),
          AccessBadges(labels: labels),
        ],
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context, false),
        child: Text(strings('cancel')),
      ),
      FilledButton(
        onPressed: () => Navigator.pop(context, true),
        child: Text(strings('confirm')),
      ),
    ],
  );
}
