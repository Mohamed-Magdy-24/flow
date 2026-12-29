import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request_grant.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_options_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/access_pick_group.dart';

/// Edit-and-approve: the full final grant, prefilled with the current
/// access plus what was asked.
class EditGrantSheet extends StatefulWidget {
  const EditGrantSheet({
    super.key,
    required this.request,
    required this.opts,
    required this.canRoles,
  });
  final AccessRequest request;
  final AccessOptions opts;
  final bool canRoles;

  @override
  State<EditGrantSheet> createState() => _EditGrantSheetState();
}

class _EditGrantSheetState extends State<EditGrantSheet> {
  late final AccessRequestGrant _grant;
  final _note = TextEditingController();

  @override
  void initState() {
    super.initState();
    _grant = AccessRequestGrant.prefill(
      widget.request,
      canGrantRoles: widget.canRoles,
    );
  }

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  void _toggle(Set<String> picked, String key, bool selected) =>
      setState(() => selected ? picked.add(key) : picked.remove(key));

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final dto = EditGrantViewDto.fromRequest(
      widget.request,
      options: widget.opts,
      canRoles: widget.canRoles,
      strings: strings,
    );
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Tk.s4,
        Tk.s4,
        Tk.s4,
        MediaQuery.of(context).viewInsets.bottom + Tk.s4,
      ),
      child: SingleChildScrollView(
        child: EditGrantBody(
          strings: strings,
          dto: dto,
          grant: _grant,
          noteController: _note,
          onToggle: _toggle,
        ),
      ),
    );
  }
}

/// The grant groups, the note and the actions.
class EditGrantBody extends StatelessWidget {
  const EditGrantBody({
    super.key,
    required this.strings,
    required this.dto,
    required this.grant,
    required this.noteController,
    required this.onToggle,
  });

  final Strings strings;
  final EditGrantViewDto dto;
  final AccessRequestGrant grant;
  final TextEditingController noteController;
  final void Function(Set<String> picked, String key, bool selected) onToggle;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(strings('req.edit'), style: flowText(Tk.tLg, w: FontWeight.w600)),
      if (dto.showRoles)
        AccessPickGroup(
          label: strings('req.roles'),
          items: dto.roleItems,
          picked: grant.roleCodes,
          showEmptyDash: false,
          onToggle: (k, v) => onToggle(grant.roleCodes, k, v),
        ),
      AccessPickGroup(
        label: strings('req.types'),
        items: dto.typeItems,
        picked: grant.typeCodes,
        showEmptyDash: false,
        onToggle: (k, v) => onToggle(grant.typeCodes, k, v),
      ),
      AccessPickGroup(
        label: strings('req.sites'),
        items: dto.siteItems,
        picked: grant.siteIds,
        showEmptyDash: false,
        onToggle: (k, v) => onToggle(grant.siteIds, k, v),
      ),
      if (dto.showCapabilities)
        AccessPickGroup(
          label: strings('req.caps'),
          items: dto.capabilityItems,
          picked: grant.capabilityKeys,
          showEmptyDash: false,
          onToggle: (k, v) => onToggle(grant.capabilityKeys, k, v),
        ),
      if (!grant.canSubmit)
        Padding(
          padding: const EdgeInsets.only(top: Tk.s2),
          child: Text(
            strings('req.nothingChosen'),
            style: flowText(Tk.tXs, color: Palette.warning),
          ),
        ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('req.note'),
        optional: true,
        controller: noteController,
        rtlAware: true,
      ),
      const SizedBox(height: Tk.s4),
      EditGrantActions(
        strings: strings,
        grant: grant,
        noteController: noteController,
      ),
    ],
  );
}

/// Cancel, or approve with exactly the grant shown.
class EditGrantActions extends StatelessWidget {
  const EditGrantActions({
    super.key,
    required this.strings,
    required this.grant,
    required this.noteController,
  });

  final Strings strings;
  final AccessRequestGrant grant;
  final TextEditingController noteController;

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.spaceBetween,
    spacing: Tk.s2,
    runSpacing: Tk.s2,
    children: [
      TextButton(
        onPressed: () => FlowPop.safePop<Object?>(context, null),
        child: Text(strings('cancel')),
      ),
      FilledButton(
        onPressed: grant.canSubmit
            ? () => FlowPop.safePop<AccessDecision>(
                context,
                grant.decision(note: noteController.text),
              )
            : null,
        child: Text(strings('req.approve')),
      ),
    ],
  );
}
