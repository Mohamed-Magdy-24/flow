import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../data/api_client.dart';
import 'screens.dart';
import 'strings.dart';
import 'theme.dart';

/// Access requests, mobile twin of the web feature: anyone asks for roles, factories, document
/// types or capabilities from the account screen; approvers (finance manager, CFO, GM) answer
/// from their inbox with approve-as-asked, edit-and-approve, or reject with a note.

class _Opts {
  _Opts(this.roles, this.types, this.sites, this.capabilities);
  final List<String> roles;
  final List<Map<String, dynamic>> types;
  final List<Map<String, dynamic>> sites;
  final List<Map<String, dynamic>> capabilities;
}

Future<_Opts> _loadOpts(ApiClient api) async {
  final m = await api.getMap('/access-requests/options');
  return _Opts(
    ((m['roles'] as List<dynamic>?) ?? const []).cast<String>(),
    ((m['types'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>(),
    ((m['sites'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>(),
    ((m['capabilities'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>(),
  );
}

String _typeLabel(Strings t, _Opts? o, String code) {
  final d = o?.types.firstWhere((x) => x['code'] == code, orElse: () => const {});
  return t('type.$code') != 'type.$code' ? t('type.$code') : '${d?[t.isAr ? 'nameAr' : 'nameEn'] ?? code}';
}

String _siteLabel(_Opts? o, String id) => '${o?.sites.firstWhere((s) => s['id'] == id, orElse: () => const {'code': '?'})['code'] ?? '?'}';

Widget _badges(Strings t, List<String> labels) => labels.isEmpty
    ? Text('-', style: flowText(Tk.tXs, color: Tk.muted))
    : Wrap(spacing: Tk.s1, runSpacing: Tk.s1, children: [for (final l in labels) FlowBadge(l)]);

List<String> _askedLabels(Strings t, _Opts? o, Map<String, dynamic> r) => [
      for (final x in (r['roleCodes'] as List? ?? const [])) t('role.$x'),
      for (final x in (r['typeCodes'] as List? ?? const [])) _typeLabel(t, o, '$x'),
      for (final x in (r['siteIds'] as List? ?? const [])) _siteLabel(o, '$x'),
      for (final x in (r['capabilityKeys'] as List? ?? const [])) t('capabilities.name.$x'),
    ];

/// The account-screen card: send a request, watch the pending one, withdraw it, read the answer.
class RequestAccessCard extends StatefulWidget {
  const RequestAccessCard({super.key, required this.session, required this.me});
  final Session session;
  final Map<String, dynamic> me;
  @override
  State<RequestAccessCard> createState() => _RequestAccessCardState();
}

class _RequestAccessCardState extends State<RequestAccessCard> {
  late Future<(List<Map<String, dynamic>>, _Opts)> _data = _load();
  Strings get t => widget.session.strings;

  Future<(List<Map<String, dynamic>>, _Opts)> _load() async {
    final items = ((await widget.session.api.getMap('/access-requests/mine'))['items'] as List<dynamic>?) ?? const [];
    final opts = await _loadOpts(widget.session.api);
    return (items.cast<Map<String, dynamic>>(), opts);
  }

  Future<void> _reload() async {
    final d = _load();
    setState(() { _data = d; });
  }

  Future<void> _cancel(String id) async {
    try {
      await widget.session.api.post('/access-requests/$id/cancel', {});
      if (mounted) { ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t('req.cancelled')))); _reload(); }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failureText(t, e))));
    }
  }

  Future<void> _ask(_Opts opts) async {
    final sent = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Tk.surface, builder: (_) => _AskSheet(session: widget.session, opts: opts, me: widget.me));
    if (sent == true && mounted) { ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t('req.sent')))); _reload(); }
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<(List<Map<String, dynamic>>, _Opts)>(
      future: _data,
      builder: (context, snap) {
        final items = snap.data?.$1 ?? const <Map<String, dynamic>>[];
        final opts = snap.data?.$2;
        final pend = items.where((x) => x['status'] == 'pending').firstOrNull;
        final hist = items.where((x) => x['status'] != 'pending').take(5);
        return FlowCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t('req.requestTitle'), style: flowText(Tk.tMd, w: FontWeight.w600)),
            const SizedBox(height: Tk.s3),
            if (pend != null) ...[
              _badges(t, _askedLabels(t, opts, pend)),
              const SizedBox(height: Tk.s2),
              Text('${pend['reason'] ?? ''}', style: flowText(Tk.tXs, color: Tk.muted, height: 1.4)),
              const SizedBox(height: Tk.s2),
              Row(children: [
                FlowBadge(t('req.pending'), tone: Tone.warning),
                const Spacer(),
                TextButton(onPressed: () => _cancel('${pend['id']}'), child: Text(t('req.cancel'))),
              ]),
            ] else
              Align(alignment: AlignmentDirectional.centerStart, child: OutlinedButton(onPressed: opts == null ? null : () => _ask(opts), child: Text(t('req.request')))),
            if (hist.isNotEmpty) ...[
              const SizedBox(height: Tk.s3),
              Text(t('req.history'), style: flowText(Tk.tXs, color: Tk.muted)),
              for (final r in hist)
                Padding(
                  padding: const EdgeInsets.only(top: Tk.s2),
                  child: Row(children: [
                    _StatusBadge(t: t, status: '${r['status']}'),
                    const SizedBox(width: Tk.s2),
                    Expanded(child: Text('${r['decisionNote'] ?? (r['decidedByName'] != null ? t('req.decidedBy').replaceAll('{name}', '${r['decidedByName']}') : '')}', style: flowText(Tk.tXs, color: Tk.muted), overflow: TextOverflow.ellipsis)),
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
class _AskSheet extends StatefulWidget {
  const _AskSheet({required this.session, required this.opts, required this.me});
  final Session session;
  final _Opts opts;
  final Map<String, dynamic> me;
  @override
  State<_AskSheet> createState() => _AskSheetState();
}

class _AskSheetState extends State<_AskSheet> {
  final _reason = TextEditingController();
  final Set<String> _roles = {}, _types = {}, _sites = {}, _caps = {};
  bool _busy = false;
  Strings get t => widget.session.strings;

  int get _chosen => _roles.length + _types.length + _sites.length + _caps.length;
  bool get _valid => _reason.text.trim().length >= 3 && _chosen > 0;

  Future<void> _send() async {
    setState(() => _busy = true);
    try {
      await widget.session.api.postMap('/access-requests', {'reason': _reason.text.trim(), 'roleCodes': _roles.toList(), 'typeCodes': _types.toList(), 'siteIds': _sites.toList(), 'capabilityKeys': _caps.toList()});
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) { setState(() => _busy = false); ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failureText(t, e)))); }
    }
  }

  Widget _pickGroup(String label, List<(String, String)> items, Set<String> picked) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2), child: Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted))),
        if (items.isEmpty) Text('-', style: flowText(Tk.tXs, color: Tk.subtle)),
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
          _pickGroup(t('req.roles'), [for (final r in o.roles.where((r) => !myRoles.contains(r))) (r, t('role.$r'))], _roles),
          _pickGroup(t('req.types'), [for (final x in o.types.where((x) => !myTypes.contains(x['code']))) ('${x['code']}', _typeLabel(t, o, '${x['code']}'))], _types),
          _pickGroup(t('req.sites'), [for (final s in o.sites.where((s) => !mySites.contains(s['id']))) ('${s['id']}', '${s['code']} · ${t.isAr ? s['nameAr'] : s['nameEn']}')], _sites),
          _pickGroup(t('req.caps'), [for (final c in o.capabilities) ('${c['key']}', t('capabilities.name.${c['key']}'))], _caps),
          if (_chosen == 0) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('req.nothingChosen'), style: flowText(Tk.tXs, color: Tk.muted))),
          const SizedBox(height: Tk.s4),
          Row(children: [
            TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
            const Spacer(),
            FilledButton(onPressed: _valid && !_busy ? _send : null, child: Text(t('req.send'))),
          ]),
        ]),
      ),
    );
  }
}

/// The approver inbox: pending requests with the requester's profile, then the answered ones.
class AccessRequestsScreen extends StatefulWidget {
  const AccessRequestsScreen({super.key, required this.session});
  final Session session;
  @override
  State<AccessRequestsScreen> createState() => _AccessRequestsScreenState();
}

class _AccessRequestsScreenState extends State<AccessRequestsScreen> {
  late Future<(List<Map<String, dynamic>>, _Opts)> _data = _load();
  bool _canRoles = false;
  Strings get t => widget.session.strings;

  Future<(List<Map<String, dynamic>>, _Opts)> _load() async {
    final m = await widget.session.api.getMap('/access-requests');
    final items = ((m['items'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>();
    final opts = await _loadOpts(widget.session.api);
    try {
      final me = await widget.session.api.getMap('/me');
      _canRoles = (me['effective'] as Map?)?['manageUserRoles'] == true;
    } catch (_) {}
    return (items, opts);
  }

  Future<void> _reload() async {
    final d = _load();
    setState(() { _data = d; });
  }

  Future<void> _act(String id, String action, Map<String, dynamic> body, String okText) async {
    try {
      await widget.session.api.post('/access-requests/$id/$action', body);
      if (mounted) { ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(okText))); _reload(); }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failureText(t, e))));
    }
  }

  Future<void> _reject(Map<String, dynamic> r) async {
    final note = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        backgroundColor: Tk.surface,
        title: Text(t('req.rejectTitle'), style: flowText(Tk.tLg, w: FontWeight.w600)),
        content: FlowField(label: t('req.note'), controller: note, rtlAware: true),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))),
          FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('req.reject'))),
        ],
      ),
    );
    if (ok == true) _act('${r['id']}', 'reject', note.text.trim().isEmpty ? {} : {'note': note.text.trim()}, t('settings.saved'));
  }

  Future<void> _edit(Map<String, dynamic> r, _Opts opts) async {
    final ok = await showModalBottomSheet<Map<String, dynamic>>(context: context, isScrollControlled: true, backgroundColor: Tk.surface, builder: (_) => _EditGrantSheet(session: widget.session, request: r, opts: opts, canRoles: _canRoles));
    if (ok != null && mounted) _act('${r['id']}', 'approve', ok, t('settings.saved'));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop())),
      body: FutureBuilder<(List<Map<String, dynamic>>, _Opts)>(
        future: _data,
        builder: (context, snap) {
          if (snap.hasError) return Center(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted)));
          if (!snap.hasData) return const Center(child: CircularProgressIndicator());
          final (items, opts) = snap.data!;
          if (items.isEmpty) return Center(child: Text(t('req.empty'), style: flowText(Tk.tSm, color: Tk.muted)));
          final pend = items.where((x) => x['status'] == 'pending').toList();
          final hist = items.where((x) => x['status'] != 'pending').toList();
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('req.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            Text(t('req.subtitle'), style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
            const SizedBox(height: Tk.s3),
            for (final r in pend) _pendingCard(r, opts),
            if (hist.isNotEmpty) ...[
              Padding(padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2), child: Text(t('req.history'), style: flowText(Tk.tSm, w: FontWeight.w600, color: Tk.muted))),
              for (final r in hist)
                FlowCard(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Expanded(child: Text('${(r['requester'] as Map?)?['fullName'] ?? ''}', style: flowText(Tk.tSm, w: FontWeight.w600))),
                      _StatusBadge(t: t, status: '${r['status']}'),
                    ]),
                    const SizedBox(height: Tk.s2),
                    _badges(t, _askedLabels(t, opts, r)),
                    if (r['decisionNote'] != null) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text('${r['decisionNote']}', style: flowText(Tk.tXs, color: Tk.muted))),
                    if (r['decidedByName'] != null) Padding(padding: const EdgeInsets.only(top: Tk.s1), child: Text(t('req.decidedBy').replaceAll('{name}', '${r['decidedByName']}'), style: flowText(Tk.tXs, color: Tk.subtle))),
                  ]),
                ),
            ],
          ]);
        },
      ),
    );
  }

  Widget _pendingCard(Map<String, dynamic> r, _Opts opts) {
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
            if (subtitle.isNotEmpty) Text(subtitle, style: flowText(Tk.tXs, color: Tk.muted, height: 1.4)),
          ])),
        ]),
        const SizedBox(height: Tk.s2),
        Text(t('req.current'), style: flowText(Tk.tXs, color: Tk.muted)),
        const SizedBox(height: Tk.s1),
        _badges(t, [for (final x in (u['roleCodes'] as List? ?? const [])) t('role.$x'), for (final x in (u['typeCodes'] as List? ?? const [])) _typeLabel(t, opts, '$x')]),
        const SizedBox(height: Tk.s2),
        Text(t('req.askedFor'), style: flowText(Tk.tXs, color: Tk.muted)),
        const SizedBox(height: Tk.s1),
        _badges(t, _askedLabels(t, opts, r)),
        const SizedBox(height: Tk.s2),
        Text('${r['reason'] ?? ''}', style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
        if (needsTop) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('req.needsTop'), style: flowText(Tk.tXs, color: Tk.warning))),
        const SizedBox(height: Tk.s3),
        Wrap(alignment: WrapAlignment.end, spacing: Tk.s1, runSpacing: Tk.s1, children: [
          TextButton(onPressed: () => _reject(r), child: Text(t('req.reject'))),
          TextButton(onPressed: () => _edit(r, opts), child: Text(t('req.edit'))),
          FilledButton(onPressed: needsTop ? null : () => _act('${r['id']}', 'approve', {}, t('settings.saved')), child: Text(t('req.approve'))),
        ]),
      ]),
    );
  }
}

/// Edit-and-approve: the full final grant, prefilled with the current access plus what was asked.
class _EditGrantSheet extends StatefulWidget {
  const _EditGrantSheet({required this.session, required this.request, required this.opts, required this.canRoles});
  final Session session;
  final Map<String, dynamic> request;
  final _Opts opts;
  final bool canRoles;
  @override
  State<_EditGrantSheet> createState() => _EditGrantSheetState();
}

class _EditGrantSheetState extends State<_EditGrantSheet> {
  late final Set<String> _roles, _types, _sites, _caps;
  final _note = TextEditingController();
  Strings get t => widget.session.strings;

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
        Padding(padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2), child: Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted))),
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
          if (widget.canRoles) _group(t('req.roles'), [for (final r in o.roles) (r, t('role.$r'))], _roles),
          _group(t('req.types'), [for (final x in o.types) ('${x['code']}', _typeLabel(t, o, '${x['code']}'))], _types),
          _group(t('req.sites'), [for (final s in o.sites) ('${s['id']}', '${s['code']} · ${t.isAr ? s['nameAr'] : s['nameEn']}')], _sites),
          if (widget.canRoles && widget.request['capabilityKeys'] != null && (widget.request['capabilityKeys'] as List).isNotEmpty)
            _group(t('req.caps'), [for (final c in (widget.request['capabilityKeys'] as List)) ('$c', t('capabilities.name.$c'))], _caps),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('req.note'), controller: _note, rtlAware: true),
          const SizedBox(height: Tk.s4),
          Row(children: [
            TextButton(onPressed: () => Navigator.of(context).pop(null), child: Text(t('cancel'))),
            const Spacer(),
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
