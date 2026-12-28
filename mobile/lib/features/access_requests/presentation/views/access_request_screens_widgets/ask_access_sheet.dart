import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/ask_access_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_options_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/ask_access_form_body.dart';

/// The request form: reason plus roles, locations, document types and
/// capabilities, limited to what the grant model offers.
class AskAccessSheet extends StatelessWidget {
  const AskAccessSheet({super.key, required this.opts, required this.me});
  final AccessOptions opts;
  final MeAccount me;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => AskAccessCubit(
      context.read<AccessRequestRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: AskAccessForm(opts: opts, me: me),
  );
}

class AskAccessForm extends StatefulWidget {
  const AskAccessForm({super.key, required this.opts, required this.me});
  final AccessOptions opts;
  final MeAccount me;

  @override
  State<AskAccessForm> createState() => _AskAccessFormState();
}

class _AskAccessFormState extends State<AskAccessForm> {
  final _reason = TextEditingController();
  final Set<String> _roles = {}, _types = {}, _sites = {}, _caps = {};
  bool _sending = false;

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  Strings get t => context.read<LocaleCubit>().state;

  int get _chosen =>
      _roles.length + _types.length + _sites.length + _caps.length;
  bool get _valid => _reason.text.trim().length >= 3 && _chosen > 0;

  List<String> get _confirmLabels {
    final labels = AccessOptionsViewDto(options: widget.opts, strings: t);
    return [
      for (final r in _roles) t('roles.$r'),
      for (final x in _types) labels.typeLabel(x),
      for (final x in _sites) labels.siteLabel(x),
      for (final x in _caps) t('capabilities.name.$x'),
    ];
  }

  Future<void> _send() async {
    if (_sending || !_valid) return;
    final cubit = context.read<AskAccessCubit>();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (_) => ConfirmAskDialog(
        strings: t,
        reason: _reason.text.trim(),
        labels: _confirmLabels,
      ),
    );
    if (confirmed != true || !mounted || _sending) return;
    setState(() => _sending = true);
    try {
      final ok = await cubit.send(
        reason: _reason.text,
        roles: _roles,
        types: _types,
        sites: _sites,
        capabilities: _caps,
      );
      if (ok && mounted) FlowPop.safePop<Object?>(context, true);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  void _toggle(Set<String> picked, String key, bool selected) =>
      setState(() => selected ? picked.add(key) : picked.remove(key));

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final dto = AskFormViewDto.fromOptions(
      widget.opts,
      me: widget.me,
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
        child: AskAccessFormBody(
          strings: strings,
          dto: dto,
          reasonController: _reason,
          roles: _roles,
          types: _types,
          sites: _sites,
          caps: _caps,
          sending: _sending,
          valid: _valid,
          chosen: _chosen,
          onReasonChanged: () => setState(() {}),
          onToggle: _toggle,
          onSend: _send,
        ),
      ),
    );
  }
}
