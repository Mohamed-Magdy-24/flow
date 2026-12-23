import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/access_requests_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/ask_access_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/request_access_cubit.dart';

/// Access requests, mobile twin of the web feature: anyone asks for roles, factories, document
/// types or capabilities from the account screen; approvers (finance manager, CFO, GM) answer
/// from their inbox with approve-as-asked, edit-and-approve, or reject with a note.

String _typeLabel(Strings t, AccessOptions? o, String code) {
  final d = o?.types.firstWhere((x) => x['code'] == code, orElse: () => const {});
  return t('type.$code') != 'type.$code' ? t('type.$code') : '${d?[t.isAr ? 'nameAr' : 'nameEn'] ?? code}';
}

String _siteLabel(AccessOptions? o, String id) => '${o?.sites.firstWhere((s) => s['id'] == id, orElse: () => const {'code': '?'})['code'] ?? '?'}';

Widget _badges(Strings t, List<String> labels) => labels.isEmpty
    ? Text('-', style: flowText(Tk.tXs, color: Palette.muted))
    : Wrap(spacing: Tk.s1, runSpacing: Tk.s1, children: [for (final l in labels) FlowBadge(l)]);

List<String> _askedLabels(Strings t, AccessOptions? o, Map<String, dynamic> r) => [
      for (final x in (r['roleCodes'] as List? ?? const [])) t('roles.$x'),
      for (final x in (r['typeCodes'] as List? ?? const [])) _typeLabel(t, o, '$x'),
      for (final x in (r['siteIds'] as List? ?? const [])) _siteLabel(o, '$x'),
      for (final x in (r['capabilityKeys'] as List? ?? const [])) t('capabilities.name.$x'),
    ];

/// The account-screen card: send a request, watch the pending one, withdraw it, read the answer.
class RequestAccessCard extends StatelessWidget {
  const RequestAccessCard({super.key, required this.me});
  final JsonMap me;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => RequestAccessCubit(context.read<AccessRequestRepository>(), context.read<NoticeCubit>()),
        child: _RequestAccessView(me: me),
      );
}

class _RequestAccessView extends StatelessWidget {
  const _RequestAccessView({required this.me});
  final JsonMap me;

  Future<void> _ask(BuildContext context, AccessOptions opts) async {
    final cubit = context.read<RequestAccessCubit>();
    final sent = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Palette.surface, builder: (_) => _AskSheet(opts: opts, me: me));
    if (sent == true) cubit.sent();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<RequestAccessCubit>();
    return BlocBuilder<RequestAccessCubit, ResourceState<MyRequests>>(
      builder: (context, state) {
        final data = state is ResourceLoaded<MyRequests> ? state.data : null;
        final items = data?.items ?? const <JsonMap>[];
        final opts = data?.options;
        final pend = items.where((x) => x['status'] == 'pending').firstOrNull;
        final hist = items.where((x) => x['status'] != 'pending').take(5);
        return FlowCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t('req.requestTitle'), style: flowText(Tk.tMd, w: FontWeight.w600)),
            const SizedBox(height: Tk.s3),
            if (pend != null) ...[
              _badges(t, _askedLabels(t, opts, pend)),
              const SizedBox(height: Tk.s2),
              Text('${pend['reason'] ?? ''}', style: flowText(Tk.tXs, color: Palette.muted, height: 1.4)),
              const SizedBox(height: Tk.s2),
              Row(children: [
                FlowBadge(t('req.pending'), tone: Tone.warning),
                const Spacer(),
                TextButton(onPressed: () => cubit.cancel('${pend['id']}'), child: Text(t('req.cancel'))),
              ]),
            ] else
              Align(alignment: AlignmentDirectional.centerStart, child: OutlinedButton(onPressed: opts == null ? null : () => _ask(context, opts), child: Text(t('req.request')))),
            if (hist.isNotEmpty) ...[
              const SizedBox(height: Tk.s3),
              Text(t('req.history'), style: flowText(Tk.tXs, color: Palette.muted)),
              for (final r in hist)
                Padding(
                  padding: const EdgeInsets.only(top: Tk.s2),
                  child: Row(children: [
                    _StatusBadge(t: t, status: '${r['status']}'),
                    const SizedBox(width: Tk.s2),
                    Expanded(child: Text('${r['decisionNote'] ?? (r['decidedByName'] != null ? t('req.decidedBy').replaceAll('{name}', '${r['decidedByName']}') : '')}', style: flowText(Tk.tXs, color: Palette.muted), overflow: TextOverflow.ellipsis)),
                  ]),
                ),
            ],
          ]),
        );
      },
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.t, required this.status});
  final Strings t;
  final String status;
  @override
  Widget build(BuildContext context) {
    final (label, tone) = switch (status) {
      'approved' => (t('req.approved'), Tone.success),
      'rejected' => (t('req.rejected'), Tone.danger),
      'cancelled' => (t('req.withdrawn'), Tone.neutral),
      _ => (t('req.pending'), Tone.warning),
    };
    return FlowBadge(label, tone: tone);
  }
}

/// The request form: reason plus roles, factories, document types and capabilities, limited to what the grant model offers.
class _AskSheet extends StatelessWidget {
  const _AskSheet({required this.opts, required this.me});
  final AccessOptions opts;
  final JsonMap me;
  @override
  Widget build(BuildContext context) => BlocProvider(create: (context) => AskAccessCubit(context.read<AccessRequestRepository>(), context.read<NoticeCubit>()), child: _AskForm(opts: opts, me: me));
}

class _AskForm extends StatefulWidget {
  const _AskForm({required this.opts, required this.me});
  final AccessOptions opts;
  final JsonMap me;
  @override
  State<_AskForm> createState() => _AskFormState();
}

class _AskFormState extends State<_AskForm> {
  final _reason = TextEditingController();
  final Set<String> _roles = {}, _types = {}, _sites = {}, _caps = {};
  Strings get t => context.read<LocaleCubit>().state;

  int get _chosen => _roles.length + _types.length + _sites.length + _caps.length;
  bool get _valid => _reason.text.trim().length >= 3 && _chosen > 0;

  Future<void> _send() async {
    final ok = await context.read<AskAccessCubit>().send(reason: _reason.text, roles: _roles, types: _types, sites: _sites, capabilities: _caps);
    if (ok && mounted) Navigator.of(context).pop(true);
  }

  Widget _pickGroup(String label, List<(String, String)> items, Set<String> picked) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2), child: Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted))),
        if (items.isEmpty) Text('-', style: flowText(Tk.tXs, color: Palette.subtle)),
        Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
          for (final (k, label) in items) FilterChip(label: Text(label), selected: picked.contains(k), onSelected: (v) => setState(() => v ? picked.add(k) : picked.remove(k))),
        ]),
      ]);

  @override
  Widget build(BuildContext context) {
    final myRoles = ((widget.me['roles'] as List<dynamic>?) ?? const []).cast<String>();
    final myTypes = ((widget.me['typeCodes'] as List<dynamic>?) ?? const []).cast<String>();
    final mySites = ((widget.me['sites'] as List<dynamic>?) ?? const []).map((s) => s is Map ? '${s['id']}' : '$s').toSet();
    final o = widget.opts;
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t('req.requestTitle'), style: flowText(Tk.tLg, w: FontWeight.w600)),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('req.reason'), controller: _reason, hint: t('req.reasonHint'), rtlAware: true, onChanged: (_) => setState(() {})),
          _pickGroup(t('req.roles'), [for (final r in o.roles.where((r) => !myRoles.contains(r))) (r, t('roles.$r'))], _roles),
          _pickGroup(t('req.types'), [for (final x in o.types.where((x) => !myTypes.contains(x['code']))) ('${x['code']}', _typeLabel(t, o, '${x['code']}'))], _types),
          _pickGroup(t('req.sites'), [for (final s in o.sites.where((s) => !mySites.contains(s['id']))) ('${s['id']}', '${s['code']} · ${t.isAr ? s['nameAr'] : s['nameEn']}')], _sites),
          _pickGroup(t('req.caps'), [for (final c in o.capabilities) ('${c['key']}', t('capabilities.name.${c['key']}'))], _caps),
          if (_chosen == 0) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('req.nothingChosen'), style: flowText(Tk.tXs, color: Palette.muted))),
          const SizedBox(height: Tk.s4),
          Wrap(alignment: WrapAlignment.spaceBetween, spacing: Tk.s2, runSpacing: Tk.s2, children: [
            TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
            FilledButton(onPressed: _valid && !context.watch<AskAccessCubit>().state ? _send : null, child: Text(t('req.send'))),
          ]),
        ]),
      ),
    );
  }
}

/// The approver inbox: pending requests with the requester's profile, then the answered ones.
class AccessRequestsScreen extends StatelessWidget {
  const AccessRequestsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => AccessRequestsCubit(context.read<AccessRequestRepository>(), context.read<ProfileRepository>(), context.read<NoticeCubit>()),
        child: const _AccessRequestsView(),
      );
}

class _AccessRequestsView extends StatefulWidget {
  const _AccessRequestsView();
  @override
  State<_AccessRequestsView> createState() => _AccessRequestsViewState();
}

class _AccessRequestsViewState extends State<_AccessRequestsView> {
  Strings get t => context.read<LocaleCubit>().state;
  bool _canRoles = false;

  Future<void> _reject(Map<String, dynamic> r) async {
    final note = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        backgroundColor: Palette.surface,
        title: Text(t('req.rejectTitle'), style: flowText(Tk.tLg, w: FontWeight.w600)),
        content: SingleChildScrollView(child: FlowField(label: t('req.note'), controller: note, rtlAware: true)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))),
          FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('req.reject'))),
        ],
      ),
    );
    if (ok == true && mounted) context.read<AccessRequestsCubit>().decide('${r['id']}', 'reject', note.text.trim().isEmpty ? {} : {'note': note.text.trim()}, 'settings.saved');
  }

  Future<void> _edit(Map<String, dynamic> r, AccessOptions opts) async {
    final cubit = context.read<AccessRequestsCubit>();
    final ok = await showModalBottomSheet<Map<String, dynamic>>(context: context, isScrollControlled: true, backgroundColor: Palette.surface, builder: (_) => _EditGrantSheet(request: r, opts: opts, canRoles: _canRoles));
    if (ok != null) cubit.decide('${r['id']}', 'approve', ok, 'settings.saved');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop())),
      body: BlocBuilder<AccessRequestsCubit, ResourceState<ApprovalInbox>>(
        builder: (context, state) {
          if (state is ResourceFailed<ApprovalInbox>) return Center(child: Text(state.failure.sentence(t), style: flowText(Tk.tSm, color: Palette.muted)));
          if (state is! ResourceLoaded<ApprovalInbox>) return const Center(child: FlowLoading(size: 64));
          final items = state.data.items;
          final opts = state.data.options;
          _canRoles = state.data.canGrantRoles;
          if (items.isEmpty) return Center(child: Text(t('req.empty'), style: flowText(Tk.tSm, color: Palette.muted)));
          final pend = items.where((x) => x['status'] == 'pending').toList();
          final hist = items.where((x) => x['status'] != 'pending').toList();
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('req.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            Text(t('req.subtitle'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s3),
            for (final r in pend) _pendingCard(r, opts),
            if (hist.isNotEmpty) ...[
              Padding(padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2), child: Text(t('req.history'), style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.muted))),
              for (final r in hist)
                FlowCard(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Expanded(child: Text('${(r['requester'] as Map?)?['fullName'] ?? ''}', style: flowText(Tk.tSm, w: FontWeight.w600))),
                      _StatusBadge(t: t, status: '${r['status']}'),
                    ]),
                    const SizedBox(height: Tk.s2),
                    _badges(t, _askedLabels(t, opts, r)),
                    if (r['decisionNote'] != null) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text('${r['decisionNote']}', style: flowText(Tk.tXs, color: Palette.muted))),
                    if (r['decidedByName'] != null) Padding(padding: const EdgeInsets.only(top: Tk.s1), child: Text(t('req.decidedBy').replaceAll('{name}', '${r['decidedByName']}'), style: flowText(Tk.tXs, color: Palette.subtle))),
                  ]),
                ),
            ],
          ]);
        },
      ),
    );
  }

  Widget _pendingCard(Map<String, dynamic> r, AccessOptions opts) {
    final u = ((r['requester'] as Map?) ?? const {}).cast<String, dynamic>();
    final hasTopAsk = ((r['roleCodes'] as List?) ?? const []).isNotEmpty || ((r['capabilityKeys'] as List?) ?? const []).isNotEmpty;
    final needsTop = hasTopAsk && !_canRoles;
    final subtitle = [
      '${u['jobTitle'] ?? ''}',
      if (u['departmentId'] != null) '${t.isAr ? u['departmentNameAr'] : u['departmentNameEn']}',
      ((u['siteCodes'] as List?) ?? const []).join(', '),
      '${u['email'] ?? ''}',
    ].where((x) => x.isNotEmpty).join(' · ');
    return FlowCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${u['fullName'] ?? ''} · ${u['publicId'] ?? ''}', style: flowText(Tk.tSm, w: FontWeight.w600)),
            if (subtitle.isNotEmpty) Text(subtitle, style: flowText(Tk.tXs, color: Palette.muted, height: 1.4)),
          ])),
        ]),
        const SizedBox(height: Tk.s2),
        Text(t('req.current'), style: flowText(Tk.tXs, color: Palette.muted)),
        const SizedBox(height: Tk.s1),
        _badges(t, [for (final x in (u['roleCodes'] as List? ?? const [])) t('roles.$x'), for (final x in (u['typeCodes'] as List? ?? const [])) _typeLabel(t, opts, '$x')]),
        const SizedBox(height: Tk.s2),
        Text(t('req.askedFor'), style: flowText(Tk.tXs, color: Palette.muted)),
        const SizedBox(height: Tk.s1),
        _badges(t, _askedLabels(t, opts, r)),
        const SizedBox(height: Tk.s2),
        Text('${r['reason'] ?? ''}', style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
        if (needsTop) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('req.needsTop'), style: flowText(Tk.tXs, color: Palette.warning))),
        const SizedBox(height: Tk.s3),
        Wrap(alignment: WrapAlignment.end, spacing: Tk.s1, runSpacing: Tk.s1, children: [
          TextButton(onPressed: () => _reject(r), child: Text(t('req.reject'))),
          TextButton(onPressed: () => _edit(r, opts), child: Text(t('req.edit'))),
          FilledButton(onPressed: needsTop ? null : () => context.read<AccessRequestsCubit>().decide('${r['id']}', 'approve', {}, 'settings.saved'), child: Text(t('req.approve'))),
        ]),
      ]),
    );
  }
}

/// Edit-and-approve: the full final grant, prefilled with the current access plus what was asked.
class _EditGrantSheet extends StatefulWidget {
  const _EditGrantSheet({required this.request, required this.opts, required this.canRoles});
  final Map<String, dynamic> request;
  final AccessOptions opts;
  final bool canRoles;
  @override
  State<_EditGrantSheet> createState() => _EditGrantSheetState();
}

class _EditGrantSheetState extends State<_EditGrantSheet> {
  late final Set<String> _roles, _types, _sites, _caps;
  final _note = TextEditingController();
  Strings get t => context.read<LocaleCubit>().state;

  @override
  void initState() {
    super.initState();
    final r = widget.request;
    final u = ((r['requester'] as Map?) ?? const {});
    _roles = {...?(u['roleCodes'] as List?), ...?(r['roleCodes'] as List?)}.cast<String>();
    _types = {...?(u['typeCodes'] as List?), ...?(r['typeCodes'] as List?)}.cast<String>();
    _sites = {...?(u['siteIds'] as List?), ...?(r['siteIds'] as List?)}.cast<String>();
    _caps = {...?(r['capabilityKeys'] as List?)}.cast<String>();
  }

  Widget _group(String label, List<(String, String)> items, Set<String> picked) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2), child: Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted))),
        Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
          for (final (k, label) in items) FilterChip(label: Text(label), selected: picked.contains(k), onSelected: (v) => setState(() => v ? picked.add(k) : picked.remove(k))),
        ]),
      ]);

  @override
  Widget build(BuildContext context) {
    final o = widget.opts;
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t('req.edit'), style: flowText(Tk.tLg, w: FontWeight.w600)),
          if (widget.canRoles) _group(t('req.roles'), [for (final r in o.roles) (r, t('roles.$r'))], _roles),
          _group(t('req.types'), [for (final x in o.types) ('${x['code']}', _typeLabel(t, o, '${x['code']}'))], _types),
          _group(t('req.sites'), [for (final s in o.sites) ('${s['id']}', '${s['code']} · ${t.isAr ? s['nameAr'] : s['nameEn']}')], _sites),
          if (widget.canRoles && widget.request['capabilityKeys'] != null && (widget.request['capabilityKeys'] as List).isNotEmpty)
            _group(t('req.caps'), [for (final c in (widget.request['capabilityKeys'] as List)) ('$c', t('capabilities.name.$c'))], _caps),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('req.note'), controller: _note, rtlAware: true),
          const SizedBox(height: Tk.s4),
          Wrap(alignment: WrapAlignment.spaceBetween, spacing: Tk.s2, runSpacing: Tk.s2, children: [
            TextButton(onPressed: () => Navigator.of(context).pop(null), child: Text(t('cancel'))),
            FilledButton(
              onPressed: () => Navigator.of(context).pop({
                'roleCodes': _roles.toList(),
                'typeCodes': _types.toList(),
                'siteIds': _sites.toList(),
                'capabilityKeys': _caps.toList(),
                if (_note.text.trim().isNotEmpty) 'note': _note.text.trim(),
              }),
              child: Text(t('req.approve')),
            ),
          ]),
        ]),
      ),
    );
  }
}
