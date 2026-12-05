import 'package:file_picker/file_picker.dart' as fp;
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'dart:typed_data';

import 'access_requests.dart';
import 'api.dart';
import 'granular.dart';
import 'screens.dart';
import 'strings.dart';
import 'theme.dart';

PreferredSizeWidget _backBar(Strings t, BuildContext context) => FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop()));

void _toast(BuildContext c, String m) => ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text(m)));

/// Account settings, same sections as the web page: profile, what you can do, password and signed-in devices.
class AccountScreen extends StatefulWidget {
  const AccountScreen({super.key, required this.session});
  final Session session;
  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  final _name = TextEditingController(), _job = TextEditingController(), _phone = TextEditingController();
  final _cur = TextEditingController(), _new = TextEditingController(), _conf = TextEditingController();
  Map<String, dynamic>? _me;
  List<Map<String, dynamic>> _sessions = const [];
  List<int>? _avatar;
  Object? _error;
  bool _saving = false, _changing = false, _photoBusy = false;

  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final me = await widget.session.api.getMap('/me');
      if (!mounted) return;
      setState(() {
        _me = me;
        _name.text = '${me['fullName'] ?? ''}';
        _job.text = '${me['jobTitle'] ?? ''}';
        _phone.text = '${me['phone'] ?? ''}';
      });
      _loadAvatar();
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
    _loadSessions();
  }

  Future<void> _loadAvatar() async {
    final me = _me;
    if (me == null || me['hasAvatar'] != true || me['id'] == null) {
      if (mounted) setState(() => _avatar = null);
      return;
    }
    try {
      final b = await widget.session.api.download('/users/${me['id']}/avatar?v=${DateTime.now().millisecondsSinceEpoch}');
      if (mounted) setState(() => _avatar = b);
    } catch (_) {}
  }

  Future<void> _uploadPhoto() async {
    fp.PlatformFile? f;
    try {
      f = await fp.FilePicker.pickFile(type: fp.FileType.image);
    } catch (_) {
      return; // No picker on this platform.
    }
    if (f == null) return;
    final bytes = await f.readAsBytes();
    setState(() => _photoBusy = true);
    try {
      await widget.session.api.uploadMap('/me/avatar', f.name, bytes);
      if (mounted) _toast(context, t('account.photoSaved'));
      await _load();
    } catch (e) {
      if (mounted) _toast(context, e is ApiException && e.status == 400 ? t('account.photoTooBig') : failureText(t, e));
    } finally {
      if (mounted) setState(() => _photoBusy = false);
    }
  }

  Future<void> _removePhoto() async {
    setState(() => _photoBusy = true);
    try {
      await widget.session.api.delete('/me/avatar');
      if (mounted) _toast(context, t('account.photoRemoved'));
      await _load();
    } catch (e) {
      if (mounted) _toast(context, failureText(t, e));
    } finally {
      if (mounted) setState(() => _photoBusy = false);
    }
  }

  Future<void> _loadSessions() async {
    try {
      final r = ((await widget.session.api.getMap('/me/sessions'))['items'] as List<dynamic>).cast<Map<String, dynamic>>();
      if (mounted) setState(() => _sessions = r);
    } catch (_) {}
  }

  bool get _dirty => _me != null && (_name.text.trim() != '${_me!['fullName'] ?? ''}' || _job.text.trim() != '${_me!['jobTitle'] ?? ''}' || _phone.text.trim() != '${_me!['phone'] ?? ''}');
  bool get _validName => _name.text.trim().length >= 2;
  bool get _canChange => _cur.text.isNotEmpty && _new.text.length >= 8 && _conf.text == _new.text;

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      await widget.session.api.patch('/me', {'fullName': _name.text.trim(), 'jobTitle': _job.text.trim().isEmpty ? null : _job.text.trim(), 'phone': _phone.text.trim().isEmpty ? null : _phone.text.trim()});
      if (mounted) _toast(context, t('saved'));
      await _load();
    } catch (e) {
      if (mounted) _toast(context, failureText(t, e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _changePassword() async {
    setState(() => _changing = true);
    try {
      await widget.session.api.changePassword(_cur.text, _new.text);
      _cur.clear(); _new.clear(); _conf.clear();
      if (mounted) _toast(context, t('account.passwordChanged'));
      await _loadSessions();
    } catch (e) {
      if (mounted) _toast(context, failureText(t, e));
    } finally {
      if (mounted) setState(() => _changing = false);
    }
  }

  Future<void> _end(String? id) async {
    try {
      if (id == null) { await widget.session.api.post('/me/sessions/revoke-others', {}); } else { await widget.session.api.delete('/me/sessions/$id'); }
      if (mounted) _toast(context, t('saved'));
      await _loadSessions();
    } catch (e) {
      if (mounted) _toast(context, failureText(t, e));
    }
  }

  String _when(String? iso) {
    final d = DateTime.tryParse(iso ?? '')?.toLocal();
    if (d == null) return '-';
    String two(int n) => n.toString().padLeft(2, '0');
    return '${d.year}-${two(d.month)}-${two(d.day)} ${two(d.hour)}:${two(d.minute)}';
  }

  Widget _chips(List<dynamic> items, String empty) => items.isEmpty
      ? Text(empty, style: flowText(Tk.tXs, color: Tk.muted))
      : Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [for (final i in items) FlowBadge('$i', tone: Tone.neutral)]);

  Widget _label(String s) => Padding(padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2), child: Text(s, style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted)));

  @override
  Widget build(BuildContext context) {
    final me = _me;
    return Scaffold(
      appBar: _backBar(t, context),
      body: me == null
          ? Center(child: _error == null ? const CircularProgressIndicator() : Text(failureText(t, _error!), style: flowText(Tk.tSm, color: Tk.muted)))
          : ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
              Text(t('account.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
              const SizedBox(height: Tk.s4),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('account.profile'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                const SizedBox(height: Tk.s3),
                Row(children: [
                  CircleAvatar(radius: 28, backgroundColor: Tk.surfaceHover, backgroundImage: _avatar == null ? null : MemoryImage(Uint8List.fromList(_avatar!)), child: _avatar == null ? Text('${me['fullName'] ?? ''}'.trim().isEmpty ? '?' : '${me['fullName']}'.trim()[0].toUpperCase()) : null),
                  const SizedBox(width: Tk.s3),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Wrap(spacing: Tk.s2, children: [
                      OutlinedButton(onPressed: _photoBusy ? null : _uploadPhoto, child: Text(t('account.upload'))),
                      if (me['hasAvatar'] == true) TextButton(onPressed: _photoBusy ? null : _removePhoto, child: Text(t('account.removePhoto'))),
                    ]),
                    Text(t('account.photoHint'), style: flowText(Tk.tXs, color: Tk.muted)),
                  ])),
                ]),
                _label(t('account.flowId')),
                Text('${me['publicId'] ?? ''}', textDirection: TextDirection.ltr, style: flowText(Tk.tMd, w: FontWeight.w600)),
                Text(t('account.flowIdHint'), style: flowText(Tk.tXs, color: Tk.muted)),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.fullName'), controller: _name, rtlAware: true, onChanged: (_) => setState(() {})),
                const SizedBox(height: Tk.s3),
                _label(t('account.email')),
                Text('${me['email'] ?? ''}', textDirection: TextDirection.ltr, style: flowText(Tk.tSm)),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.jobTitle'), controller: _job, rtlAware: true, onChanged: (_) => setState(() {})),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.phone'), controller: _phone, keyboard: TextInputType.phone, onChanged: (_) => setState(() {})),
                const SizedBox(height: Tk.s4),
                Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(onPressed: _validName && _dirty && !_saving ? _save : null, child: Text(t('account.saveProfile')))),
              ])),
              const SizedBox(height: Tk.s3),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('account.myAccess'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                _label(t('account.roles')),
                _chips(((me['roles'] as List<dynamic>?) ?? const []).map((r) => t('role.$r')).toList(), t('account.noRoles')),
                _label(t('account.types')),
                _chips((me['typeCodes'] as List<dynamic>?) ?? const [], t('account.noTypes')),
                _label(t('account.sites')),
                _chips(((me['sites'] as List<dynamic>?) ?? const []).map((s) => (s as Map<String, dynamic>)['code'] ?? s['nameEn']).toList(), t('account.noSites')),
                const SizedBox(height: Tk.s3),
                Text(t('account.accessNote'), style: flowText(Tk.tXs, color: Tk.muted, height: 1.5)),
              ])),
              const SizedBox(height: Tk.s3),
              RequestAccessCard(session: widget.session, me: me),
              const SizedBox(height: Tk.s3),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('account.security'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                const SizedBox(height: Tk.s1),
                Text(t('account.securityHint'), style: flowText(Tk.tXs, color: Tk.muted)),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.currentPassword'), controller: _cur, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), onChanged: (_) => setState(() {})),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.newPassword'), controller: _new, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), hint: t('account.passwordHint'), onChanged: (_) => setState(() {})),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.confirmPassword'), controller: _conf, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), onChanged: (_) => setState(() {})),
                if (_conf.text.isNotEmpty && _conf.text != _new.text) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('account.passwordMismatch'), style: flowText(Tk.tXs, color: Tk.danger))),
                const SizedBox(height: Tk.s4),
                Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(onPressed: _canChange && !_changing ? _changePassword : null, child: Text(t('account.changePassword')))),
                _label(t('account.sessions')),
                Text(t('account.sessionsHint'), style: flowText(Tk.tXs, color: Tk.muted)),
                const SizedBox(height: Tk.s2),
                for (final s in _sessions)
                  Padding(
                    padding: const EdgeInsets.only(top: Tk.s2),
                    child: Row(children: [
                      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(s['current'] == true ? t('account.thisDevice') : t('account.sessions'), style: flowText(Tk.tSm, w: FontWeight.w500)),
                        Text('${t('account.startedAt')}: ${_when(s['startedAt'] as String?)}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.muted)),
                        Text('${t('account.lastActive')}: ${_when(s['lastActiveAt'] as String?)}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.muted)),
                      ])),
                      if (s['current'] != true) TextButton(onPressed: () => _end('${s['id']}'), child: Text(t('account.endSession'))),
                    ]),
                  ),
                if (_sessions.where((s) => s['current'] != true).isEmpty) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('account.noOtherSessions'), style: flowText(Tk.tXs, color: Tk.muted)))
                else Align(alignment: AlignmentDirectional.centerStart, child: TextButton(onPressed: () => _end(null), child: Text(t('account.endOthers')))),
              ])),
            ]),
    );
  }
}

const _events = ['awaiting_action', 'approved', 'at_purchasing', 'returned', 'return_to_relay', 'paid', 'purchased', 'cancelled', 'chat_message', 'dm_message', 'delegation_started', 'access_granted', 'step_reminder', 'step_escalated'];

/// Which events land in the notifications list. Same fourteen events as the web page, saved one tap at a time.
class NotificationPrefsScreen extends StatefulWidget {
  const NotificationPrefsScreen({super.key, required this.session});
  final Session session;
  @override
  State<NotificationPrefsScreen> createState() => _NotificationPrefsScreenState();
}

class _NotificationPrefsScreenState extends State<NotificationPrefsScreen> {
  Set<String>? _muted;
  Object? _error;
  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    widget.session.api.getMap('/notification-prefs').then((m) {
      if (mounted) setState(() => _muted = ((m['muted'] as List<dynamic>?) ?? const []).cast<String>().toSet());
    }).catchError((Object e) {
      if (mounted) setState(() => _error = e);
    });
  }

  Future<void> _toggle(String event, bool muted) async {
    final before = {..._muted!};
    setState(() => muted ? _muted!.add(event) : _muted!.remove(event));
    try {
      await widget.session.api.put('/notification-prefs', {'event': event, 'muted': muted});
    } catch (e) {
      if (!mounted) return;
      setState(() => _muted = before);
      _toast(context, failureText(t, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final muted = _muted;
    return Scaffold(
      appBar: _backBar(t, context),
      body: muted == null
          ? Center(child: _error == null ? const CircularProgressIndicator() : Text(failureText(t, _error!), style: flowText(Tk.tSm, color: Tk.muted)))
          : ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
              Text(t('notifprefs.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
              const SizedBox(height: Tk.s2),
              Text(t('notifprefs.subtitle'), style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
              const SizedBox(height: Tk.s4),
              FlowCard(
                padding: const EdgeInsets.symmetric(horizontal: Tk.s4, vertical: Tk.s2),
                child: Column(children: [
                  for (final e in _events)
                    Row(children: [
                      Expanded(child: Text(t('notifprefs.event.$e'), style: flowText(Tk.tSm))),
                      Text(muted.contains(e) ? t('notifprefs.off') : t('notifprefs.on'), style: flowText(Tk.tXs, color: Tk.muted)),
                      Switch(value: !muted.contains(e), onChanged: (on) => _toggle(e, !on)),
                    ]),
                ]),
              ),
            ]),
    );
  }
}

/// Read-only audit log, for accounts that hold the audit capability. The server enforces it and scopes rows to visible factories.
class AuditScreen extends StatefulWidget {
  const AuditScreen({super.key, required this.session});
  final Session session;
  @override
  State<AuditScreen> createState() => _AuditScreenState();
}

class _AuditScreenState extends State<AuditScreen> {
  final _doc = TextEditingController();
  final _rows = <Map<String, dynamic>>[];
  int _page = 0, _total = 0;
  bool _loading = true;
  Object? _error;
  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    _more(reset: true);
  }

  Future<void> _more({bool reset = false}) async {
    if (reset) { _rows.clear(); _page = 0; }
    setState(() { _loading = true; _error = null; });
    try {
      final d = _doc.text.trim();
      final m = await widget.session.api.getMap('/audit-log?page=${_page + 1}${d.isEmpty ? '' : '&document=${Uri.encodeQueryComponent(d)}'}');
      if (!mounted) return;
      setState(() {
        _rows.addAll(((m['items'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>());
        _total = (m['total'] as num?)?.toInt() ?? _rows.length;
        _page += 1;
        _loading = false;
      });
    } catch (e) {
      if (mounted) setState(() { _error = e; _loading = false; });
    }
  }

  String _name(String prefix, String key) {
    final v = t('$prefix.$key');
    return v == '$prefix.$key' ? key : v;
  }

  String _when(String iso) {
    final d = DateTime.tryParse(iso)?.toLocal();
    if (d == null) return iso;
    String two(int n) => n.toString().padLeft(2, '0');
    return '${d.year}-${two(d.month)}-${two(d.day)} ${two(d.hour)}:${two(d.minute)}';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: _backBar(t, context),
      body: ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
        Text(t('audit.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
        const SizedBox(height: Tk.s2),
        Text(t('audit.subtitle'), style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
        const SizedBox(height: Tk.s4),
        FlowField(label: t('audit.docFilter'), controller: _doc, onSubmitted: (_) => _more(reset: true)),
        const SizedBox(height: Tk.s4),
        if (_error != null) FlowCard(child: Text(failureText(t, _error!), style: flowText(Tk.tSm, color: Tk.muted))),
        if (!_loading && _error == null && _rows.isEmpty) FlowCard(child: Center(child: Text(t('audit.empty'), style: flowText(Tk.tSm, color: Tk.muted)))),
        for (final r in _rows)
          Padding(
            padding: const EdgeInsets.only(bottom: Tk.s3),
            child: FlowCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('${_name('audit.action', '${r['action']}')} · ${_name('audit.entity', '${r['entity']}')}', style: flowText(Tk.tSm, w: FontWeight.w600)),
                const SizedBox(height: Tk.s1),
                Text(r['actorName'] == null ? t('audit.system') : '${r['actorName']}', style: flowText(Tk.tXs, color: Tk.muted)),
                if (r['documentNumber'] != null) Text('${r['documentNumber']}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.muted)),
                Text(_when('${r['at']}'), textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.subtle)),
              ]),
            ),
          ),
        if (_loading) const FlowCard(child: Skeleton()),
        if (!_loading && _rows.length < _total) Align(alignment: AlignmentDirectional.centerStart, child: TextButton(onPressed: _more, child: Text(t('audit.more')))),
      ]),
    );
  }
}

/// Delegations: who approves for whom, and when. Gated on admin.delegations; the delegate list is the same contact list the inbox uses.
class DelegationsScreen extends StatefulWidget {
  const DelegationsScreen({super.key, required this.session, required this.myId, this.myName = '', this.canManage = true});
  final bool canManage;
  final Session session;
  final String? myId;
  final String myName;
  @override
  State<DelegationsScreen> createState() => _DelegationsScreenState();
}

class _DelegationsScreenState extends State<DelegationsScreen> {
  late Future<List<Map<String, dynamic>>> _items;
  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    _items = _fetch();
  }

  Future<List<Map<String, dynamic>>> _fetch() async => !widget.canManage ? <Map<String, dynamic>>[] : ((await widget.session.api.getMap('/delegations'))['items'] as List<dynamic>).cast<Map<String, dynamic>>();

  void _reload() {
    final f = _fetch();
    setState(() { _items = f; });
  }

  String _when(String iso) {
    final d = DateTime.tryParse(iso)?.toLocal();
    if (d == null) return iso;
    String two(int n) => n.toString().padLeft(2, '0');
    return '${d.year}-${two(d.month)}-${two(d.day)} ${two(d.hour)}:${two(d.minute)}';
  }

  Future<void> _delete(String id) async {
    try {
      await widget.session.api.delete('/delegations/$id');
      if (mounted) _toast(context, t('saved'));
      _reload();
    } catch (e) {
      if (mounted) _toast(context, failureText(t, e));
    }
  }

  Future<void> _create() async {
    List<Map<String, dynamic>> contacts;
    try {
      contacts = ((await widget.session.api.getMap('/dm/contacts'))['items'] as List<dynamic>).cast<Map<String, dynamic>>();
    } catch (e) {
      if (mounted) _toast(context, failureText(t, e));
      return;
    }
    if (!mounted) return;
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Tk.surface,
      builder: (_) => _DelegationSheet(session: widget.session, contacts: contacts, myId: widget.myId, myName: widget.myName),
    );
    if (ok == true) _reload();
  }

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now();
    return Scaffold(
      appBar: _backBar(t, context),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: _items,
        builder: (context, snap) {
          final items = snap.data ?? const <Map<String, dynamic>>[];
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('delegation.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('delegation.subtitle'), style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            Align(alignment: AlignmentDirectional.centerStart, child: widget.canManage ? FilledButton(onPressed: _create, child: Text(t('delegation.new'))) : FilledButton.icon(onPressed: () => delegationRequest(context, widget.session), icon: const Icon(LucideIcons.userCheck, size: 16), label: Text(t('g.requestDelegation')))),
            const SizedBox(height: Tk.s4),
            if (snap.connectionState != ConnectionState.done) const FlowCard(child: Skeleton())
            else if (snap.hasError) FlowCard(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted))),
            for (final d in items)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: FlowCard(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Expanded(child: Text('${d['delegatorName']} → ${d['delegateName']}', style: flowText(Tk.tMd, w: FontWeight.w600))),
                      Builder(builder: (_) {
                        final s = DateTime.tryParse('${d['startsAt']}'), e = DateTime.tryParse('${d['endsAt']}');
                        final active = s != null && e != null && !s.isAfter(now) && now.isBefore(e);
                        return FlowBadge(active ? t('active') : t('delegation.inactive'), tone: active ? Tone.success : Tone.neutral);
                      }),
                    ]),
                    const SizedBox(height: Tk.s1),
                    Text('${_when('${d['startsAt']}')} → ${_when('${d['endsAt']}')}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.muted)),
                    Align(alignment: AlignmentDirectional.centerEnd, child: TextButton(onPressed: () => _delete('${d['id']}'), child: Text(t('delete')))),
                  ]),
                ),
              ),
          ]);
        },
      ),
    );
  }
}

class _DelegationSheet extends StatefulWidget {
  const _DelegationSheet({required this.session, required this.contacts, required this.myId, required this.myName});
  final Session session;
  final List<Map<String, dynamic>> contacts;
  final String? myId;
  final String myName;
  @override
  State<_DelegationSheet> createState() => _DelegationSheetState();
}

class _DelegationSheetState extends State<_DelegationSheet> {
  String? _delegate;
  String? _delegator; // null means myself
  List<Map<String, dynamic>> _users = const [];
  DateTime? _start, _end;
  bool _busy = false;
  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    widget.session.api.getMap('/users').then((m) {
      if (mounted) setState(() => _users = ((m['items'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>());
    }).catchError((_) {});
  }

  Future<DateTime?> _pick(DateTime? initial) async {
    final now = DateTime.now();
    final d = await showDatePicker(context: context, initialDate: initial ?? now, firstDate: now.subtract(const Duration(days: 1)), lastDate: now.add(const Duration(days: 3650)));
    if (d == null || !mounted) return null;
    final tm = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(initial ?? now));
    if (tm == null) return null;
    return DateTime(d.year, d.month, d.day, tm.hour, tm.minute);
  }

  String _fmt(DateTime? d) {
    if (d == null) return '-';
    String two(int n) => n.toString().padLeft(2, '0');
    return '${d.year}-${two(d.month)}-${two(d.day)} ${two(d.hour)}:${two(d.minute)}';
  }

  bool get _valid => _delegate != null && _start != null && _end != null && _end!.isAfter(_start!);

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await widget.session.api.post('/delegations', {'delegateId': _delegate, if (_delegator != null) 'delegatorId': _delegator, 'startsAt': _start!.toUtc().toIso8601String(), 'endsAt': _end!.toUtc().toIso8601String()});
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) { setState(() => _busy = false); _toast(context, failureText(t, e)); }
    }
  }

  @override
  Widget build(BuildContext context) {
    final people = widget.contacts.where((c) => c['id'] != (_delegator ?? widget.myId)).toList();
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t('delegation.new'), style: flowText(Tk.tLg, w: FontWeight.w600)),
          const SizedBox(height: Tk.s3),
          if (_users.isNotEmpty) ...[
            Text(t('delegation.delegator'), style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted)),
            const SizedBox(height: Tk.s2),
            DropdownButton<String?>(
              isExpanded: true,
              value: _delegator,
              items: [DropdownMenuItem(value: null, child: Text(t('delegation.myself').replaceAll('{name}', widget.myName))), for (final u in _users.where((u) => u['id'] != widget.myId)) DropdownMenuItem(value: '${u['id']}', child: Text('${u['fullName']}'))],
              onChanged: (v) => setState(() => _delegator = v),
            ),
            const SizedBox(height: Tk.s3),
          ],
          Text(t('delegation.delegate'), style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted)),
          const SizedBox(height: Tk.s2),
          DropdownButton<String>(
            isExpanded: true,
            value: _delegate,
            hint: Text(t('delegation.chooseDelegate')),
            items: [for (final c in people) DropdownMenuItem(value: '${c['id']}', child: Text('${c['full_name']}'))],
            onChanged: (v) => setState(() => _delegate = v),
          ),
          const SizedBox(height: Tk.s3),
          OutlinedButton(onPressed: () async { final d = await _pick(_start); if (d != null) setState(() => _start = d); }, child: Text('${t('delegation.startsAt')}: ${_fmt(_start)}')),
          const SizedBox(height: Tk.s2),
          OutlinedButton(onPressed: () async { final d = await _pick(_end ?? _start); if (d != null) setState(() => _end = d); }, child: Text('${t('delegation.endsAt')}: ${_fmt(_end)}')),
          const SizedBox(height: Tk.s4),
          Row(children: [
            TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
            const Spacer(),
            FilledButton(onPressed: _valid && !_busy ? _save : null, child: Text(t('delegation.create'))),
          ]),
        ]),
      ),
    );
  }
}
