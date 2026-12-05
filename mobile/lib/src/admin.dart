import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'doctype_editor.dart';
import 'granular.dart';
import 'screens.dart';
import 'strings.dart';
import 'theme.dart';

PreferredSizeWidget _bar(Strings t, BuildContext context) => FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop()));

Widget _pageTitle(Strings t, String title, String subtitle) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(title, style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
      const SizedBox(height: Tk.s2),
      Text(subtitle, style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
    ]);

void _toast(BuildContext c, String m) => ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text(m)));

/// Account access: give each account the document types, factories and department it needs. admin.access only.
class AccessScreen extends StatefulWidget {
  const AccessScreen({super.key, required this.session});
  final Session session;
  @override
  State<AccessScreen> createState() => _AccessScreenState();
}

class _AccessScreenState extends State<AccessScreen> {
  late Future<List<dynamic>> _data;
  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    _data = Future.wait([widget.session.api.getMap('/access/users'), widget.session.api.getMap('/access/options')]).then((r) => r);
  }

  void _reload() {
    final f = Future.wait([widget.session.api.getMap('/access/users'), widget.session.api.getMap('/access/options')]).then((r) => r);
    setState(() { _data = f; });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: _bar(t, context),
      body: FutureBuilder<List<dynamic>>(
        future: _data,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) return const Padding(padding: EdgeInsets.all(Tk.s4), child: FlowCard(child: Skeleton()));
          if (snap.hasError) return Center(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted)));
          final users = ((snap.data![0]['items'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>();
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            _pageTitle(t, t('access.title'), t('access.subtitle')),
            const SizedBox(height: Tk.s4),
            if (users.isEmpty) FlowCard(child: Center(child: Text(t('access.noUsers'), style: flowText(Tk.tSm, color: Tk.muted)))),
            for (final u in users)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: FlowCard(
                  onTap: () async {
                    final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Tk.surface, builder: (_) => _AccessSheet(session: widget.session, user: u, options: snap.data![1] as Map<String, dynamic>));
                    if (ok == true) _reload();
                  },
                  child: Row(children: [
                    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('${u['fullName']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
                      Text('${u['email']}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.muted)),
                      Text('${t('access.canCreate')}: ${((u['typeCodes'] as List<dynamic>?) ?? const []).isEmpty ? t('access.none') : (u['typeCodes'] as List).join(' · ')}', style: flowText(Tk.tXs, color: Tk.muted)),
                    ])),
                    FlowBadge(((u['typeCodes'] as List<dynamic>?) ?? const []).isEmpty ? t('access.pending') : t('access.active'), tone: ((u['typeCodes'] as List<dynamic>?) ?? const []).isEmpty ? Tone.warning : Tone.success),
                  ]),
                ),
              ),
          ]);
        },
      ),
    );
  }
}

class _AccessSheet extends StatefulWidget {
  const _AccessSheet({required this.session, required this.user, required this.options});
  final Session session;
  final Map<String, dynamic> user;
  final Map<String, dynamic> options;
  @override
  State<_AccessSheet> createState() => _AccessSheetState();
}

class _AccessSheetState extends State<_AccessSheet> {
  late final Set<String> _types = {...(widget.user['typeCodes'] as List? ?? const []).cast<String>()};
  late final Set<String> _sites = {...(widget.user['siteIds'] as List? ?? const []).cast<String>()};
  String? _dept;
  bool _busy = false;
  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    _dept = widget.user['departmentId'] as String?;
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await widget.session.api.put('/access/users/${widget.user['id']}', {'typeCodes': _types.toList(), 'siteIds': _sites.toList(), 'departmentId': _dept});
      if (!mounted) return; _toast(context, t('access.saved')); Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return; setState(() => _busy = false); _toast(context, failureText(t, e));
    }
  }

  Widget _checks(String label, List<Map<String, dynamic>> items, Set<String> selected, String Function(Map<String, dynamic>) idOf, String Function(Map<String, dynamic>) nameOf) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted)),
        for (final it in items)
          CheckboxListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: Text(nameOf(it), style: flowText(Tk.tSm)),
            value: selected.contains(idOf(it)),
            onChanged: (v) => setState(() => v == true ? selected.add(idOf(it)) : selected.remove(idOf(it))),
          ),
      ]);

  @override
  Widget build(BuildContext context) {
    final types = ((widget.options['types'] as List?) ?? const []).cast<Map<String, dynamic>>();
    final sites = ((widget.options['sites'] as List?) ?? const []).cast<Map<String, dynamic>>();
    final depts = ((widget.options['departments'] as List?) ?? const []).cast<Map<String, dynamic>>();
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t('access.editFor').replaceAll('{name}', '${widget.user['fullName']}'), style: flowText(Tk.tLg, w: FontWeight.w600)),
          const SizedBox(height: Tk.s3),
          _checks(t('access.types'), types, _types, (m) => '${m['code']}', (m) => '${m['code']} · ${t.isAr ? m['nameAr'] : m['nameEn']}'),
          const SizedBox(height: Tk.s3),
          _checks(t('access.sites'), sites, _sites, (m) => '${m['id']}', (m) => '${m['code']} · ${t.isAr ? m['nameAr'] : m['nameEn']}'),
          const SizedBox(height: Tk.s3),
          DropdownButton<String?>(
            isExpanded: true,
            value: _dept,
            hint: Text(t('settings.department')),
            items: [for (final d in depts) DropdownMenuItem(value: '${d['id']}', child: Text(t.isAr ? '${d['nameAr']}' : '${d['nameEn']}'))],
            onChanged: (v) => setState(() => _dept = v),
          ),
          Text(t('access.departmentHint'), style: flowText(Tk.tXs, color: Tk.muted, height: 1.5)),
          const SizedBox(height: Tk.s4),
          Row(children: [
            TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
            const Spacer(),
            FilledButton(onPressed: _busy ? null : _save, child: Text(t('save'))),
          ]),
        ]),
      ),
    );
  }
}

/// Users: create people, edit their roles and factories. admin.userRoles only. CFO and GM roles are never offered, same as the web.
class UsersScreen extends StatefulWidget {
  const UsersScreen({super.key, required this.session, required this.roleCatalog, this.eff = const {}, this.myId});
  final Map<String, dynamic> eff;
  final String? myId;
  final Session session;
  final List<String> roleCatalog;
  @override
  State<UsersScreen> createState() => _UsersScreenState();
}

class _UsersScreenState extends State<UsersScreen> {
  late Future<List<Map<String, dynamic>>> _users;
  late Future<List<Map<String, dynamic>>> _sites;
  late Future<List<Map<String, dynamic>>> _depts;
  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    _users = _fetch();
    _sites = widget.session.api.getMap('/sites').then((m) => ((m['items'] as List?) ?? const []).cast<Map<String, dynamic>>()).catchError((_) => <Map<String, dynamic>>[]);
    _depts = widget.session.api.getMap('/access/options').then((m) => ((m['departments'] as List?) ?? const []).cast<Map<String, dynamic>>()).catchError((_) => <Map<String, dynamic>>[]);
  }

  Future<List<Map<String, dynamic>>> _fetch() async => ((await widget.session.api.getMap(widget.eff['users.suspend'] == true ? '/users?includeDisabled=1' : '/users'))['items'] as List).cast<Map<String, dynamic>>();

  void _reload() {
    final f = _fetch();
    setState(() { _users = f; });
  }

  Future<void> _account(Map<String, dynamic> u, String kind) async {
    final name = Strings.iso('${u['fullName']}');
    final icon = switch (kind) { 'suspend' => LucideIcons.userX, 'reactivate' => LucideIcons.userCheck, 'reset' => LucideIcons.keyRound, _ => LucideIcons.logOut };
    if (!await confirmDialog(context, t, icon: icon, title: t('g.confirm.$kind').replaceAll('{name}', name), body: t('g.confirmBody.$kind'), danger: kind != 'reactivate')) return;
    try {
      final api = widget.session.api;
      String? temp;
      if (kind == 'suspend' || kind == 'reactivate') {
        await api.patch('/access/users/${u['id']}/status', {'status': kind == 'suspend' ? 'disabled' : 'active'});
      } else if (kind == 'reset') {
        temp = (await api.postMap('/access/users/${u['id']}/password-reset', {}))['temporaryPassword'] as String?;
      } else {
        await api.delete('/access/users/${u['id']}/sessions');
      }
      if (!mounted) return;
      _reload();
      if (temp != null) {
        await showDialog<void>(context: context, builder: (c) => AlertDialog(
          title: Row(children: [const Icon(LucideIcons.keyRound, size: 18), const SizedBox(width: Tk.s2), Expanded(child: Text(t('g.tempPasswordTitle'), style: flowText(Tk.tLg, w: FontWeight.w600)))]),
          content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t('g.tempPasswordNote'), style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
            const SizedBox(height: Tk.s3),
            SelectableText(temp!, textDirection: TextDirection.ltr, style: flowText(Tk.tLg, w: FontWeight.w600)),
          ]),
          actions: [FilledButton(onPressed: () => Navigator.pop(c), child: Text(t('g.done')))],
        ));
      } else {
        _toast(context, t('settings.saved'));
      }
    } catch (e) {
      if (mounted) _toast(context, failureText(t, e));
    }
  }

  Future<void> _open(Widget sheet) async {
    final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Tk.surface, builder: (_) => sheet);
    if (ok == true) _reload();
  }

  @override
  Widget build(BuildContext context) {
    final roles = widget.roleCatalog.where((r) => r != 'cfo' && r != 'gm').toList();
    return Scaffold(
      appBar: _bar(t, context),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: _users,
        builder: (context, snap) {
          final users = snap.data ?? const <Map<String, dynamic>>[];
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            _pageTitle(t, t('settings.usersPageTitle'), t('settings.usersPageSubtitle')),
            const SizedBox(height: Tk.s4),
            if (widget.eff['manageUserRoles'] == true) ...[
              Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(
                onPressed: () async {
                  final sites = await _sites, depts = await _depts;
                  if (!context.mounted) return;
                  _open(_UserCreateSheet(session: widget.session, roles: roles, sites: sites, depts: depts));
                },
                child: Text(t('settings.newUser')),
              )),
              const SizedBox(height: Tk.s4),
            ],
            if (snap.connectionState != ConnectionState.done) const FlowCard(child: Skeleton())
            else if (snap.hasError) FlowCard(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted))),
            for (final u in users)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: FlowCard(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Expanded(child: Text('${u['fullName']}', style: flowText(Tk.tMd, w: FontWeight.w600))),
                      if (u['status'] != null) FlowBadge(u['status'] == 'disabled' ? t('g.suspended') : t('g.active'), tone: u['status'] == 'disabled' ? Tone.danger : Tone.success),
                    ]),
                    Text('${u['email']}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.muted)),
                    const SizedBox(height: Tk.s2),
                    Wrap(spacing: Tk.s1, runSpacing: Tk.s1, children: [for (final r in (u['roleCodes'] as List? ?? const [])) FlowBadge(t('role.$r'), tone: Tone.neutral)]),
                    if (widget.eff['manageUserRoles'] == true)
                      Row(mainAxisAlignment: MainAxisAlignment.end, children: [
                        TextButton(onPressed: () => Navigator.of(context).push(flowRoute((_) => CapabilitiesScreen(session: widget.session, user: u))), child: Text(t('capabilities.button'))),
                        TextButton(onPressed: () => _open(_RolesSheet(session: widget.session, user: u, roles: roles)), child: Text(t('settings.editRoles'))),
                        TextButton(onPressed: () async { final sites = await _sites; if (!context.mounted) return; _open(_UserSitesSheet(session: widget.session, user: u, sites: sites)); }, child: Text(t('settings.sites'))),
                      ]),
                    if (u['id'] != widget.myId)
                      Wrap(spacing: Tk.s2, runSpacing: Tk.s1, children: [
                        if (widget.eff['users.suspend'] == true) OutlinedButton.icon(onPressed: () => _account(u, u['status'] == 'disabled' ? 'reactivate' : 'suspend'), icon: Icon(u['status'] == 'disabled' ? LucideIcons.userCheck : LucideIcons.userX, size: 14), label: Text(u['status'] == 'disabled' ? t('g.reactivate') : t('g.suspend'))),
                        if (widget.eff['users.resetPassword'] == true) OutlinedButton.icon(onPressed: () => _account(u, 'reset'), icon: const Icon(LucideIcons.keyRound, size: 14), label: Text(t('g.resetPassword'))),
                        if (widget.eff['security.sessions'] == true) OutlinedButton.icon(onPressed: () => _account(u, 'sessions'), icon: const Icon(LucideIcons.logOut, size: 14), label: Text(t('g.endSessions'))),
                      ]),
                  ]),
                ),
              ),
          ]);
        },
      ),
    );
  }
}

class _RolesSheet extends StatefulWidget {
  const _RolesSheet({required this.session, required this.user, required this.roles});
  final Session session;
  final Map<String, dynamic> user;
  final List<String> roles;
  @override
  State<_RolesSheet> createState() => _RolesSheetState();
}

class _RolesSheetState extends State<_RolesSheet> {
  late final Set<String> _sel = {...(widget.user['roleCodes'] as List? ?? const []).cast<String>()};
  bool _busy = false;
  Strings get t => widget.session.strings;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t('settings.editRolesFor').replaceAll('{name}', '${widget.user['fullName']}'), style: flowText(Tk.tLg, w: FontWeight.w600)),
            for (final r in widget.roles)
              CheckboxListTile(dense: true, contentPadding: EdgeInsets.zero, title: Text(t('role.$r'), style: flowText(Tk.tSm)), value: _sel.contains(r), onChanged: (v) => setState(() => v == true ? _sel.add(r) : _sel.remove(r))),
            const SizedBox(height: Tk.s3),
            Row(children: [
              TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
              const Spacer(),
              FilledButton(
                onPressed: _sel.isEmpty || _busy ? null : () async {
                  setState(() => _busy = true);
                  try {
                    await widget.session.api.put('/users/${widget.user['id']}/roles', {'roleCodes': _sel.toList()});
// ignore: use_build_context_synchronously
                    if (!mounted) return; _toast(context, t('settings.saved')); Navigator.of(context).pop(true);
                  } catch (e) {
// ignore: use_build_context_synchronously
                    if (!mounted) return; setState(() => _busy = false); _toast(context, failureText(t, e));
                  }
                },
                child: Text(t('save')),
              ),
            ]),
          ]),
        ),
      );
}

class _UserSitesSheet extends StatefulWidget {
  const _UserSitesSheet({required this.session, required this.user, required this.sites});
  final Session session;
  final Map<String, dynamic> user;
  final List<Map<String, dynamic>> sites;
  @override
  State<_UserSitesSheet> createState() => _UserSitesSheetState();
}

class _UserSitesSheetState extends State<_UserSitesSheet> {
  late final Set<String> _sel = {...(widget.user['siteIds'] as List? ?? const []).cast<String>()};
  bool _busy = false;
  Strings get t => widget.session.strings;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${widget.user['fullName']} · ${t('settings.sites')}', style: flowText(Tk.tLg, w: FontWeight.w600)),
            for (final si in widget.sites)
              CheckboxListTile(dense: true, contentPadding: EdgeInsets.zero, title: Text('${si['code']} · ${t.isAr ? si['nameAr'] : si['nameEn']}', style: flowText(Tk.tSm)), value: _sel.contains('${si['id']}'), onChanged: (v) => setState(() => v == true ? _sel.add('${si['id']}') : _sel.remove('${si['id']}'))),
            const SizedBox(height: Tk.s3),
            Row(children: [
              TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
              const Spacer(),
              FilledButton(
                onPressed: _busy ? null : () async {
                  setState(() => _busy = true);
                  try {
                    await widget.session.api.put('/users/${widget.user['id']}/sites', {'siteIds': _sel.toList()});
// ignore: use_build_context_synchronously
                    if (!mounted) return; _toast(context, t('settings.saved')); Navigator.of(context).pop(true);
                  } catch (e) {
// ignore: use_build_context_synchronously
                    if (!mounted) return; setState(() => _busy = false); _toast(context, failureText(t, e));
                  }
                },
                child: Text(t('save')),
              ),
            ]),
          ]),
        ),
      );
}

class _UserCreateSheet extends StatefulWidget {
  const _UserCreateSheet({required this.session, required this.roles, required this.sites, required this.depts});
  final Session session;
  final List<String> roles;
  final List<Map<String, dynamic>> sites;
  final List<Map<String, dynamic>> depts;
  @override
  State<_UserCreateSheet> createState() => _UserCreateSheetState();
}

class _UserCreateSheetState extends State<_UserCreateSheet> {
  final _name = TextEditingController(), _email = TextEditingController(), _password = TextEditingController();
  final Set<String> _roles = {'standard_user'};
  final Set<String> _sites = {};
  String? _dept;
  bool _busy = false;
  Strings get t => widget.session.strings;

  bool get _valid => _name.text.trim().length >= 2 && _email.text.trim().contains('@') && _password.text.length >= 8 && _roles.isNotEmpty;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t('settings.createUser'), style: flowText(Tk.tLg, w: FontWeight.w600)),
            const SizedBox(height: Tk.s3),
            FlowField(label: t('account.fullName'), controller: _name, rtlAware: true, onChanged: (_) => setState(() {})),
            const SizedBox(height: Tk.s3),
            FlowField(label: t('account.email'), controller: _email, keyboard: TextInputType.emailAddress, onChanged: (_) => setState(() {})),
            const SizedBox(height: Tk.s3),
            FlowField(label: t('settings.password'), controller: _password, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), hint: t('settings.passwordHint'), onChanged: (_) => setState(() {})),
            const SizedBox(height: Tk.s3),
            Text(t('settings.roles'), style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted)),
            Wrap(spacing: Tk.s2, children: [
              for (final r in widget.roles) FilterChip(label: Text(t('role.$r')), selected: _roles.contains(r), onSelected: (v) => setState(() => v ? _roles.add(r) : _roles.remove(r))),
            ]),
            const SizedBox(height: Tk.s3),
            Text(t('settings.sites'), style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted)),
            Wrap(spacing: Tk.s2, children: [
              for (final si in widget.sites) FilterChip(label: Text('${si['code']}'), selected: _sites.contains('${si['id']}'), onSelected: (v) => setState(() => v ? _sites.add('${si['id']}') : _sites.remove('${si['id']}'))),
            ]),
            const SizedBox(height: Tk.s3),
            DropdownButton<String?>(
              isExpanded: true,
              value: _dept,
              hint: Text(t('settings.department')),
              items: [for (final d in widget.depts) DropdownMenuItem(value: '${d['id']}', child: Text(t.isAr ? '${d['nameAr']}' : '${d['nameEn']}'))],
              onChanged: (v) => setState(() => _dept = v),
            ),
            const SizedBox(height: Tk.s4),
            Row(children: [
              TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
              const Spacer(),
              FilledButton(
                onPressed: !_valid || _busy ? null : () async {
                  setState(() => _busy = true);
                  try {
                    await widget.session.api.postMap('/users', {
                      'email': _email.text.trim(),
                      'fullName': _name.text.trim(),
                      'password': _password.text,
                      'roleCodes': _roles.toList(),
                      if (_dept != null) 'departmentId': _dept,
                      if (_sites.isNotEmpty) 'siteIds': _sites.toList(),
                    });
// ignore: use_build_context_synchronously
                    if (!mounted) return; _toast(context, t('settings.saved')); Navigator.of(context).pop(true);
                  } catch (e) {
// ignore: use_build_context_synchronously
                    if (!mounted) return; setState(() => _busy = false); _toast(context, failureText(t, e));
                  }
                },
                child: Text(t('settings.createUser')),
              ),
            ]),
          ]),
        ),
      );
}

/// Factories: create and edit them, activate and deactivate. admin.factories only.
class FactoriesScreen extends StatefulWidget {
  const FactoriesScreen({super.key, required this.session});
  final Session session;
  @override
  State<FactoriesScreen> createState() => _FactoriesScreenState();
}

class _FactoriesScreenState extends State<FactoriesScreen> {
  late Future<List<Map<String, dynamic>>> _items;
  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    _items = _fetch();
  }

  Future<List<Map<String, dynamic>>> _fetch() async => ((await widget.session.api.getMap('/sites'))['items'] as List).cast<Map<String, dynamic>>();

  void _reload() {
    final f = _fetch();
    setState(() { _items = f; });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: _bar(t, context),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: _items,
        builder: (context, snap) {
          final items = snap.data ?? const <Map<String, dynamic>>[];
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            _pageTitle(t, t('settings.factoriesTitle'), t('settings.factoriesSubtitle')),
            const SizedBox(height: Tk.s4),
            Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(
              onPressed: () async {
                final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Tk.surface, builder: (_) => _FactorySheet(session: widget.session));
                if (ok == true) _reload();
              },
              child: Text(t('settings.newFactory')),
            )),
            const SizedBox(height: Tk.s4),
            if (snap.connectionState != ConnectionState.done) const FlowCard(child: Skeleton())
            else if (snap.hasError) FlowCard(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted))),
            for (final si in items)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: FlowCard(
                  onTap: () async {
                    final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Tk.surface, builder: (_) => _FactorySheet(session: widget.session, site: si));
                    if (ok == true) _reload();
                  },
                  child: Row(children: [
                    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('${si['code']} · ${t.isAr ? si['nameAr'] : si['nameEn']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
                      if ('${si['address'] ?? ''}'.isNotEmpty) Text('${si['address']}', style: flowText(Tk.tXs, color: Tk.muted)),
                    ])),
                    FlowBadge(si['active'] == false ? t('inactive') : t('active'), tone: si['active'] == false ? Tone.neutral : Tone.success),
                  ]),
                ),
              ),
          ]);
        },
      ),
    );
  }
}

class _FactorySheet extends StatefulWidget {
  const _FactorySheet({required this.session, this.site});
  final Session session;
  final Map<String, dynamic>? site;
  @override
  State<_FactorySheet> createState() => _FactorySheetState();
}

class _FactorySheetState extends State<_FactorySheet> {
  late final _code = TextEditingController(text: '${widget.site?['code'] ?? ''}');
  late final _en = TextEditingController(text: '${widget.site?['nameEn'] ?? ''}');
  late final _ar = TextEditingController(text: '${widget.site?['nameAr'] ?? ''}');
  late final _address = TextEditingController(text: '${widget.site?['address'] ?? ''}');
  late bool _active = widget.site?['active'] != false;
  bool _busy = false;
  Strings get t => widget.session.strings;

  bool get _valid => (widget.site != null || RegExp(r'^[A-Z0-9]{1,8}$').hasMatch(_code.text.trim())) && _en.text.trim().isNotEmpty && _ar.text.trim().isNotEmpty;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(widget.site == null ? t('settings.newFactory') : '${widget.site!['code']}', style: flowText(Tk.tLg, w: FontWeight.w600)),
            const SizedBox(height: Tk.s3),
            if (widget.site == null) ...[
              FlowField(label: t('code'), controller: _code, hint: t('settings.codeHint'), onChanged: (_) => setState(() {})),
              const SizedBox(height: Tk.s3),
            ],
            FlowField(label: t('settings.nameEn'), controller: _en, onChanged: (_) => setState(() {})),
            const SizedBox(height: Tk.s3),
            FlowField(label: t('settings.nameAr'), controller: _ar, rtlAware: true, onChanged: (_) => setState(() {})),
            const SizedBox(height: Tk.s3),
            FlowField(label: t('address'), controller: _address, rtlAware: true),
            if (widget.site != null) SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(t('active'), style: flowText(Tk.tSm)), value: _active, onChanged: (v) => setState(() => _active = v)),
            const SizedBox(height: Tk.s3),
            Row(children: [
              TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
              const Spacer(),
              FilledButton(
                onPressed: !_valid || _busy ? null : () async {
                  setState(() => _busy = true);
                  try {
                    if (widget.site == null) {
                      await widget.session.api.postMap('/sites', {'code': _code.text.trim(), 'nameEn': _en.text.trim(), 'nameAr': _ar.text.trim(), if (_address.text.trim().isNotEmpty) 'address': _address.text.trim()});
                    } else {
                      await widget.session.api.patch('/sites/${widget.site!['id']}', {'nameEn': _en.text.trim(), 'nameAr': _ar.text.trim(), 'address': _address.text.trim(), 'active': _active});
                    }
// ignore: use_build_context_synchronously
                    if (!mounted) return; _toast(context, t('settings.saved')); Navigator.of(context).pop(true);
                  } catch (e) {
// ignore: use_build_context_synchronously
                    if (!mounted) return; setState(() => _busy = false); _toast(context, failureText(t, e));
                  }
                },
                child: Text(t('save')),
              ),
            ]),
          ]),
        ),
      );
}

/// Document types and their approval cycles. The list opens the same full editor the web has.
class DocTypesScreen extends StatelessWidget {
  const DocTypesScreen({super.key, required this.session});
  final Session session;

  Future<void> _openEditor(BuildContext context, {String? id}) async {
    final ok = await Navigator.of(context).push<bool>(flowRoute((_) => DocTypeEditorScreen(session: session, typeId: id)));
    if (ok == true && context.mounted) Navigator.of(context).pushReplacement(flowRoute((_) => DocTypesScreen(session: session)));
  }

  @override
  Widget build(BuildContext context) {
    final t = session.strings;
    return Scaffold(
      appBar: _bar(t, context),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: session.api.getMap('/admin/document-types').then((m) => ((m['items'] as List?) ?? const []).cast<Map<String, dynamic>>()),
        builder: (context, snap) {
          final items = snap.data ?? const <Map<String, dynamic>>[];
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            _pageTitle(t, t('docadmin.title'), t('docadmin.subtitle')),
            const SizedBox(height: Tk.s4),
            Align(alignment: AlignmentDirectional.centerStart, child: Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: FilledButton(onPressed: () => _openEditor(context), child: Text(t('docadmin.new'))))),
            if (snap.connectionState != ConnectionState.done) const FlowCard(child: Skeleton())
            else if (snap.hasError) FlowCard(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted))),
            for (final d in items)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: FlowCard(
                  onTap: () => _openEditor(context, id: '${d['id']}'),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Expanded(child: Text('${d['code']} · ${t.isAr ? d['nameAr'] : d['nameEn']}', style: flowText(Tk.tMd, w: FontWeight.w600))),
                      FlowBadge(d['enabled'] == false ? t('docadmin.disabled') : t('docadmin.enabled'), tone: d['enabled'] == false ? Tone.neutral : Tone.success),
                    ]),
                    const SizedBox(height: Tk.s1),
                    Text('${t('docadmin.steps')}: ${((d['steps'] as List?) ?? const []).length} · ${t('docadmin.fields')}: ${(((d['formSchema'] as Map?)?['fields'] as List?) ?? const []).length}${(d['inFlight'] as num? ?? 0) > 0 ? ' · ${t('docadmin.inFlight')}: ${d['inFlight']}' : ''}', style: flowText(Tk.tXs, color: Tk.muted)),
                  ]),
                ),
              ),
          ]);
        },
      ),
    );
  }
}

/// Per-user allow/deny on top of position roles, global or limited to one factory. Same model as the web dialog: default follows the roles, then the global override.
class CapabilitiesScreen extends StatefulWidget {
  const CapabilitiesScreen({super.key, required this.session, required this.user});
  final Session session;
  final Map<String, dynamic> user;
  @override
  State<CapabilitiesScreen> createState() => _CapabilitiesScreenState();
}

class _CapabilitiesScreenState extends State<CapabilitiesScreen> {
  static const _global = '';
  static const _specific = 'departments.viewSpecific';
  static const _durations = {'none': null, 'day': Duration(days: 1), 'week': Duration(days: 7), 'month': Duration(days: 30)};
  bool _loading = true;
  Object? _error;
  List<Map<String, dynamic>> _caps = const [];
  List<Map<String, dynamic>> _sites = const [];
  List<Map<String, dynamic>> _deptList = const [];
  String _scope = _global;
  String _dur = 'none';
  final Set<String> _depts = {};
  final Map<String, Map<String, String>> _values = {};
  // key|site|department -> what is stored now, so an unchanged grant keeps its own end date.
  final Map<String, Map<String, dynamic>> _orig = {};
  bool _saving = false;
  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final me = await widget.session.api.getMap('/me');
      _caps = ((((me['catalog'] as Map<String, dynamic>?)?['capabilities'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>()).where((c) => c['enforced'] == true).toList();
      try {
        _sites = ((await widget.session.api.getMap('/sites'))['items'] as List).cast<Map<String, dynamic>>();
      } catch (_) {}
      try {
        _deptList = ((await widget.session.api.getMap('/access/options'))['departments'] as List).cast<Map<String, dynamic>>();
      } catch (_) {}
      final cur = await widget.session.api.getMap('/access/users/${widget.user['id']}/capabilities');
      for (final o in ((cur['overrides'] as List?) ?? const []).cast<Map<String, dynamic>>()) {
        final dept = '${o['departmentId'] ?? ''}';
        final scope = '${o['siteId'] ?? ''}';
        _orig['${o['key']}|$scope|$dept'] = {'effect': '${o['effect']}', 'expiresAt': o['expiresAt']};
        if (dept.isNotEmpty) {
          _depts.add(dept);
          continue;
        }
        _values[scope] = {...?_values[scope], '${o['key']}': '${o['effect']}'};
      }
      if (mounted) setState(() => _loading = false);
    } catch (e) {
      if (mounted) setState(() { _error = e; _loading = false; });
    }
  }

  bool _heldByRole(Map<String, dynamic> c) => c['everyone'] == true || ((c['roles'] as List?) ?? const []).any((r) => ((widget.user['roleCodes'] as List?) ?? const []).contains(r));

  bool _defaultState(Map<String, dynamic> c) {
    if (_scope == _global) return _heldByRole(c);
    final g = _values[_global]?['${c['key']}'];
    if (g == 'allow') return true;
    if (g == 'deny') return false;
    return _heldByRole(c);
  }

  Map<String, dynamic> _expiry(String id, String effect) {
    final o = _orig[id];
    if (o != null && o['effect'] == effect) return o['expiresAt'] == null ? const {} : {'expiresAt': o['expiresAt']};
    final d = _durations[_dur];
    return d == null ? const {} : {'expiresAt': DateTime.now().toUtc().add(d).toIso8601String()};
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    final overrides = [
      for (final e in _values.entries)
        for (final kv in e.value.entries)
          if (kv.value != 'default' && kv.key != _specific) {'key': kv.key, 'effect': kv.value, if (e.key.isNotEmpty) 'siteId': e.key, ..._expiry('${kv.key}|${e.key}|', kv.value)},
      for (final d in _depts) {'key': _specific, 'effect': 'allow', 'departmentId': d, ..._expiry('$_specific||$d', 'allow')},
    ];
    try {
      await widget.session.api.put('/access/users/${widget.user['id']}/capabilities', {'overrides': overrides});
      if (!mounted) return;
      _toast(context, t('settings.saved'));
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _saving = false);
      _toast(context, failureText(t, e));
    }
  }

  Future<void> _readOnly(bool on) async {
    try {
      await widget.session.api.put('/access/users/${widget.user['id']}/read-only', {'readOnly': on});
      if (mounted) _toast(context, t('settings.saved'));
    } catch (e) {
      if (mounted) _toast(context, failureText(t, e));
    }
  }

  IconData _areaIcon(String a) => switch (a) {
        'visibility' => LucideIcons.eye,
        'documents' => LucideIcons.fileText,
        'files' => LucideIcons.paperclip,
        'approvals' => LucideIcons.checkCheck,
        'tracking' => LucideIcons.route,
        'reports' => LucideIcons.chartPie,
        'archive' => LucideIcons.archive,
        'users' => LucideIcons.users,
        'security' => LucideIcons.shieldCheck,
        'communication' => LucideIcons.megaphone,
        'delegations' => LucideIcons.userCheck,
        _ => LucideIcons.slidersHorizontal,
      };

  Widget _seg(Map<String, dynamic> c) {
    final cur = _values[_scope]?['${c['key']}'] ?? 'default';
    Widget chip(String v, String label) {
      final on = cur == v;
      final tone = v == 'allow' ? Tk.success : v == 'deny' ? Tk.danger : Tk.text;
      return Expanded(
        child: GestureDetector(
          onTap: () => setState(() => _values[_scope] = {...?_values[_scope], '${c['key']}': v}),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: Tk.s2),
            alignment: Alignment.center,
            decoration: BoxDecoration(color: on ? tone : Colors.transparent, borderRadius: BorderRadius.circular(Tk.rMd)),
            child: Text(label, style: flowText(Tk.tXs, w: FontWeight.w600, color: on ? Tk.inverseText : Tk.muted)),
          ),
        ),
      );
    }
    return Container(
      decoration: BoxDecoration(color: Tk.bg, border: Border.all(color: Tk.border), borderRadius: BorderRadius.circular(Tk.rMd)),
      padding: const EdgeInsets.all(2),
      child: Row(children: [
        chip('default', t('capabilities.default').replaceAll('{state}', _defaultState(c) ? t('capabilities.has') : t('capabilities.hasNot'))),
        chip('allow', t('capabilities.allow')),
        chip('deny', t('capabilities.deny')),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    final areas = <String, List<Map<String, dynamic>>>{};
    for (final c in _caps) {
      if (c['key'] == _specific) continue;
      areas.putIfAbsent('${c['area']}', () => []).add(c);
    }
    return Scaffold(
      appBar: _bar(t, context),
      body: _loading
          ? Center(child: _error == null ? const CircularProgressIndicator() : Text(failureText(t, _error!), style: flowText(Tk.tSm, color: Tk.muted)))
          : ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
              Text(t('capabilities.title').replaceAll('{name}', '${widget.user['fullName']}'), style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2)),
              const SizedBox(height: Tk.s2),
              Text(t('capabilities.note'), style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
              const SizedBox(height: Tk.s4),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [const Icon(LucideIcons.factory, size: 16), const SizedBox(width: Tk.s2), Text(t('capabilities.scope'), style: flowText(Tk.tSm, w: FontWeight.w600))]),
                DropdownButton<String>(
                  isExpanded: true,
                  value: _scope,
                  items: [
                    DropdownMenuItem(value: _global, child: Text(t('allFactories'))),
                    for (final si in _sites) DropdownMenuItem(value: '${si['id']}', child: Text('${si['code']} · ${t.isAr ? si['nameAr'] : si['nameEn']}')),
                  ],
                  onChanged: (v) => setState(() => _scope = v ?? _global),
                ),
                const SizedBox(height: Tk.s3),
                Row(children: [const Icon(LucideIcons.clock, size: 16), const SizedBox(width: Tk.s2), Text(t('capabilities.expiry'), style: flowText(Tk.tSm, w: FontWeight.w600))]),
                const SizedBox(height: Tk.s2),
                Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
                  for (final d in _durations.keys)
                    ChoiceChip(label: Text(t('g.dur.$d')), selected: _dur == d, onSelected: (_) => setState(() => _dur = d)),
                ]),
              ])),
              for (final area in areas.entries) ...[
                Padding(padding: const EdgeInsets.only(top: Tk.s5, bottom: Tk.s2), child: Row(children: [
                  Icon(_areaIcon(area.key), size: 16, color: Tk.muted),
                  const SizedBox(width: Tk.s2),
                  Text(t('capabilities.area.${area.key}'), style: flowText(Tk.tSm, w: FontWeight.w600, color: Tk.muted)),
                ])),
                for (final c in area.value)
                  Padding(
                    padding: const EdgeInsets.only(bottom: Tk.s2),
                    child: FlowCard(
                      padding: const EdgeInsets.all(Tk.s4),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(t('capabilities.name.${c['key']}'), style: flowText(Tk.tSm, w: FontWeight.w600)),
                        const SizedBox(height: Tk.s3),
                        _seg(c),
                      ]),
                    ),
                  ),
                if (area.key == 'visibility' && _deptList.isNotEmpty)
                  FlowCard(
                    padding: const EdgeInsets.all(Tk.s4),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [const Icon(LucideIcons.building2, size: 16), const SizedBox(width: Tk.s2), Expanded(child: Text(t('capabilities.departments'), style: flowText(Tk.tSm, w: FontWeight.w600)))]),
                      const SizedBox(height: Tk.s3),
                      Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
                        for (final d in _deptList)
                          FilterChip(
                            label: Text('${t.isAr ? d['nameAr'] : d['nameEn']}'),
                            selected: _depts.contains('${d['id']}'),
                            onSelected: (v) => setState(() { v ? _depts.add('${d['id']}') : _depts.remove('${d['id']}'); }),
                          ),
                      ]),
                    ]),
                  ),
              ],
              const SizedBox(height: Tk.s5),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [const Icon(LucideIcons.lock, size: 16), const SizedBox(width: Tk.s2), Text(t('capabilities.readOnly'), style: flowText(Tk.tSm, w: FontWeight.w600))]),
                const SizedBox(height: Tk.s2),
                Text(t('capabilities.readOnlyHint'), style: flowText(Tk.tXs, color: Tk.muted, height: 1.5)),
                const SizedBox(height: Tk.s2),
                Wrap(spacing: Tk.s2, children: [
                  OutlinedButton(onPressed: () => _readOnly(true), child: Text(t('capabilities.readOnlyOn'))),
                  OutlinedButton(onPressed: () => _readOnly(false), child: Text(t('capabilities.readOnlyOff'))),
                ]),
              ])),
              const SizedBox(height: Tk.s4),
              FilledButton(onPressed: _saving ? null : _save, child: Text(t('save'))),
            ]),
    );
  }
}
