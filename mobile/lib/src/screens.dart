import 'package:material_ui/material_ui.dart';

import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'api.dart';
import 'access_requests.dart';
import 'admin.dart';
import 'archive.dart';
import 'granular.dart';
import 'home.dart';
import 'messages.dart';
import 'new_document.dart';
import 'settings.dart';
import 'strings.dart';
import 'tracking.dart';
import 'theme.dart';

class Session {
  Session(this.api, this.strings, this.onLanguage, this.onSignedOut);
  final ApiClient api;
  final Strings strings;
  final VoidCallback onLanguage;
  final VoidCallback onSignedOut;
}

/// The sentence a person reads when a request failed. Each cause has its own text.
String failureText(Strings t, Object error) => switch (failureKind(error)) {
      FailureKind.rateLimited => t('rateLimited'),
      FailureKind.sessionEnded => t('sessionEnded'),
      FailureKind.serverProblem => t('serverProblem'),
      FailureKind.network => t('network'),
      FailureKind.other => t('failed'),
    };

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.api, required this.strings, required this.onLanguage, required this.onSignedIn});
  final ApiClient api;
  final Strings strings;
  final VoidCallback onLanguage;
  final VoidCallback onSignedIn;
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _server = TextEditingController();
  final _name = TextEditingController();
  final _position = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  bool _register = false;
  bool _rememberMe = true;
  String? _error;
  List<dynamic> _departments = const [];
  String? _factory;
  String? _departmentId;

  Future<void> _loadDepartments() async {
    try {
      final list = await widget.api.registrationDepartments(_server.text);
      if (mounted) setState(() => _departments = list);
    } catch (e) {
      if (mounted) setState(() => _error = failureText(widget.strings, e));
    }
  }

  /// A refused sign-in (wrong password, locked account) reads as wrong email or password. A rate limit or server problem never does.
  String _signInError(Object e) {
    final kind = failureKind(e);
    final refused = kind == FailureKind.sessionEnded || kind == FailureKind.other;
    return refused ? widget.strings('invalidLogin') : failureText(widget.strings, e);
  }

  String _registerError(Object e) => e is ApiException && e.status == 409 ? widget.strings('exists') : failureText(widget.strings, e);

  void _toggleMode() {
    setState(() { _register = !_register; _error = null; });
    if (_register && _departments.isEmpty && (compiledApiUrl.isNotEmpty || _server.text.trim().isNotEmpty)) _loadDepartments();
  }

  Future<void> _submit() async {
    final t = widget.strings;
    if (_register) {
      if (_name.text.trim().length < 2 || _email.text.trim().isEmpty || _departmentId == null || _position.text.trim().isEmpty) { setState(() => _error = t('fieldsRequired')); return; }
      if (_password.text.length < 8) { setState(() => _error = t('weak')); return; }
      if (_password.text != _confirm.text) { setState(() => _error = t('mismatch')); return; }
    }
    setState(() { _busy = true; _error = null; });
    try {
      if (_register) {
        await widget.api.register(_server.text, fullName: _name.text.trim(), email: _email.text.trim(), password: _password.text, departmentId: _departmentId!, jobTitle: _position.text, locale: widget.strings.code);
      } else {
        await widget.api.login(_server.text, _email.text.trim(), _password.text, rememberMe: _rememberMe);
      }
      widget.onSignedIn();
    } catch (e) {
      setState(() => _error = _register ? _registerError(e) : _signInError(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.strings;
    List<String> factories() => <String>{for (final d in _departments) (d as Map<String, dynamic>)['siteCode'] as String}.toList()..sort();
    List<dynamic> deps() => [for (final d in _departments) if ((d as Map<String, dynamic>)['siteCode'] == _factory) d];
    String depName(dynamic d) => (t.isAr ? d['nameAr'] : d['nameEn']) as String;
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(Tk.s4),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 416),
              child: PageIn(
                child: FlowCard(
                  padding: const EdgeInsets.all(Tk.s8),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    const Center(child: FlowLogo(size: 56)),
                    const SizedBox(height: Tk.s3),
                    Text(t(_register ? 'regTitle' : 'title'), textAlign: TextAlign.center, style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.5)),
                    const SizedBox(height: Tk.s3),
                    Text(t(_register ? 'regNote' : 'tagline'), textAlign: TextAlign.center, style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
                    const SizedBox(height: Tk.s6),
                    if (compiledApiUrl.isEmpty) ...[
                      FlowField(label: t('server'), controller: _server, hint: t('serverHint'), keyboard: TextInputType.url),
                      const SizedBox(height: Tk.s4),
                    ],
                    if (_register) ...[
                      FlowField(label: t('fullName'), controller: _name, keyboard: TextInputType.name, rtlAware: true),
                      const SizedBox(height: Tk.s4),
                      FlowPicker(label: t('factory'), placeholder: t('factoryPick'), value: _factory, options: () => {for (final f in factories()) f: f}, onBeforeOpen: _loadDepartments, onChanged: (v) => setState(() { _factory = v; _departmentId = null; })),
                      const SizedBox(height: Tk.s4),
                      FlowPicker(label: t('department'), placeholder: t('departmentPick'), value: _departmentId, options: () => {for (final d in deps()) d['id'] as String: depName(d)}, onChanged: (v) => setState(() => _departmentId = v)),
                      const SizedBox(height: Tk.s4),
                      FlowField(label: t('position'), controller: _position, rtlAware: true),
                      const SizedBox(height: Tk.s4),
                    ],
                    FlowField(label: t('email'), controller: _email, keyboard: TextInputType.emailAddress),
                    const SizedBox(height: Tk.s4),
                    FlowField(label: t('password'), controller: _password, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), onSubmitted: _register ? null : (_) => _submit()),
                    if (_register) ...[
                      const SizedBox(height: Tk.s4),
                      FlowField(label: t('confirmPassword'), controller: _confirm, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), onSubmitted: (_) => _submit()),
                    ],
                    if (!_register) ...[
                      const SizedBox(height: Tk.s3),
                      InkWell(
                        onTap: () => setState(() => _rememberMe = !_rememberMe),
                        borderRadius: BorderRadius.circular(Tk.rSm),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: Tk.s1),
                          child: Row(children: [
                            SizedBox(height: 24, width: 24, child: Checkbox(value: _rememberMe, onChanged: (v) => setState(() => _rememberMe = v ?? true))),
                            const SizedBox(width: Tk.s2),
                            Flexible(child: Text(t('rememberMe'), style: flowText(Tk.tSm, color: Tk.muted))),
                          ]),
                        ),
                      ),
                    ],
                    if (_error != null) Padding(padding: const EdgeInsets.only(top: Tk.s3), child: Text(_error!, style: flowText(Tk.tXs, color: Tk.danger))),
                    const SizedBox(height: Tk.s4),
                    DecoratedBox(
                      decoration: BoxDecoration(borderRadius: BorderRadius.circular(Tk.rMd), boxShadow: _busy ? null : Tk.shadowPill),
                      child: FilledButton(onPressed: _busy ? null : _submit, child: _busy ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Tk.inverseText)) : Text(t(_register ? 'regSubmit' : 'signIn'))),
                    ),
                    const SizedBox(height: Tk.s3),
                    Center(child: TextButton(onPressed: _toggleMode, child: Text(t(_register ? 'haveAccount' : 'newHere')))),
                    Center(child: TextButton(onPressed: widget.onLanguage, child: Text(t('language')))),
                  ]),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

enum _View { home, mine, approvals, all, notifications, messages }

/// The app shell, same structure as the web phone shell: topbar with menu, bell and language, a drawer with the desk and support groups, a user box and sign-out.
class DocumentsScreen extends StatefulWidget {
  const DocumentsScreen({super.key, required this.session});
  final Session session;
  @override
  State<DocumentsScreen> createState() => _DocumentsScreenState();
}

class _DocumentsScreenState extends State<DocumentsScreen> {
  final _scaffold = GlobalKey<ScaffoldState>();
  _View? _view;
  Map<String, dynamic>? _me;
  int _unread = 0, _inboxTotal = 0, _mineTotal = 0, _dmUnread = 0, _reqPending = 0;
  List<Map<String, dynamic>> _types = const [];
  String _q = '';
  final _search = TextEditingController();
  late Future<Map<String, dynamic>> _data;

  Session get _s => widget.session;
  bool get _approver => ((_me?['roles'] as List<dynamic>?) ?? const []).any((r) => r != 'standard_user');
  _View get _current => _view ?? _View.home;

  @override
  void initState() {
    super.initState();
    _data = _fetch(_current);
    _loadMe();
  }

  /// Profile and counters. Each one is optional: a failure leaves the shell usable.
  Future<void> _loadMe() async {
    try {
      final me = await _s.api.getMap('/me');
      if (!mounted) return;
      setState(() => _me = me);
    } catch (_) {}
    try {
      final ty = ((await _s.api.getMap('/document-types'))['items'] as List<dynamic>).cast<Map<String, dynamic>>();
      if (mounted) setState(() => _types = ty);
    } catch (_) {}
    _loadCounts();
  }

  List<Map<String, dynamic>> get _sites => ((_me?['sites'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>();

  Future<void> _newDocument() async {
    final id = await Navigator.of(context).push<String>(flowRoute((_) => NewDocumentScreen(session: _s, types: _types, sites: _sites, canOnBehalf: _me?['effective']?['documents.createOnBehalf'] == true)));
    if (id == null || !mounted) return;
    _reload();
    _openDoc(id);
  }

  Future<void> _loadCounts() async {
    Future<int> total(String path, String key) async {
      try { return ((await _s.api.getMap(path))[key] as num?)?.toInt() ?? 0; } catch (_) { return 0; }
    }
    final n = await total('/notifications?page=1&page_size=1', 'unread');
    final i = _approver ? await total('/inbox?page=1&page_size=1', 'total') : 0;
    final m = await total('/documents?scope=mine&page=1&page_size=1', 'total');
    final d = await total('/dm/conversations', 'unreadTotal');
    var rq = 0;
    if (_me?['effective']?['manageAccess'] == true || _me?['effective']?['manageUserRoles'] == true) rq = await total('/access-requests', 'pending');
    if (mounted) setState(() { _unread = n; _inboxTotal = i; _mineTotal = m; _dmUnread = d; _reqPending = rq; });
  }

  Future<Map<String, dynamic>> _fetch(_View v) => v == _View.home ? Future.value(const <String, dynamic>{}) : _s.api.getMap(switch (v) {
        _View.home => '/me',
        _View.mine => '/documents?scope=mine${_qParam()}',
        _View.all => '/documents?scope=visible${_qParam()}',
        _View.approvals => '/inbox',
        _View.notifications => '/notifications',
        _View.messages => '/dm/conversations',
      });

  String _qParam() => _q.isEmpty ? '' : '&q=${Uri.encodeQueryComponent(_q)}';

  void _open(_View v) {
    if (v != _current) { _q = ''; _search.clear(); }
    setState(() { _view = v; _data = _fetch(v); });
    _loadCounts();
  }

  void _reload() => _open(_current);

  String _title(Strings t) => switch (_current) {
        _View.home => t('navHome'),
        _View.mine => t('navMine'),
        _View.all => t('navAll'),
        _View.approvals => t('navApprovals'),
        _View.notifications => t('navNotifications'),
        _View.messages => t('inboxTitle'),
      };

  @override
  Widget build(BuildContext context) {
    final t = _s.strings;
    return Scaffold(
      key: _scaffold,
      drawer: _drawer(t),
      appBar: FlowTopBar(
        leading: RoundIconButton(icon: LucideIcons.menu, tooltip: t('menu'), onPressed: () => _scaffold.currentState?.openDrawer()),
        actions: [
          if (_types.isNotEmpty && _sites.isNotEmpty && _me?['effective']?['documents.create'] != false) NewButton(tooltip: t('newBtn'), onPressed: _newDocument),
          _Bell(count: _unread, tooltip: t('navNotifications'), onPressed: () => _open(_View.notifications)),
        ],
      ),
      body: _current == _View.home
          ? HomeView(
              key: ValueKey('${_me != null}-${_s.api.activeSite}'),
              session: _s,
              me: _me,
              approver: _approver,
              sites: _sites,
              onSite: () => setState(() {}),
              onOpenDoc: _openDoc,
              onGo: (v) => _open(switch (v) { 'approvals' => _View.approvals, _ => _View.mine }),
            )
          : FutureBuilder<Map<String, dynamic>>(
        future: _data,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return ListView(padding: const EdgeInsets.all(Tk.s4), children: [
              for (var i = 0; i < 4; i++) const Padding(padding: EdgeInsets.only(bottom: Tk.s3), child: FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Skeleton(width: 140), SizedBox(height: Tk.s3), Skeleton()]))),
            ]);
          }
          if (snap.hasError) return Center(child: Column(mainAxisSize: MainAxisSize.min, children: [Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted)), TextButton(onPressed: _reload, child: Text(t('retry')))]));
          final items = (snap.data!['items'] as List<dynamic>?) ?? const [];
          final isNotes = _current == _View.notifications;
          return RefreshIndicator(
            color: Tk.inverseBg,
            onRefresh: () async { _reload(); await _data; },
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: Text(_title(t), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)))),
                if (_sites.length > 1 && (_current == _View.mine || _current == _View.all || _current == _View.approvals))
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: DropdownButton<String?>(
                    isExpanded: true,
                    value: _s.api.activeSite,
                    hint: Text(t('factory')),
                    items: [DropdownMenuItem(value: null, child: Text(t('allFactories'))), for (final si in _sites) DropdownMenuItem(value: '${si['id']}', child: Text('${si['code'] ?? si['nameEn']}'))],
                    onChanged: (v) { _s.api.activeSite = v; _reload(); },
                  ))),
                if (_current == _View.mine || _current == _View.all)
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: FlowField(label: t('search'), controller: _search, rtlAware: true, onSubmitted: (v) { _q = v.trim(); _reload(); }))),
                if (isNotes && _me?['effective']?['communication.announce'] == true)
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Align(alignment: AlignmentDirectional.centerStart, child: FilledButton.icon(onPressed: () => announceSheet(context, _s), icon: const Icon(LucideIcons.megaphone, size: 16), label: Text(t('g.announce')))))),
                if (_current == _View.messages)
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(onPressed: () => startConversation(context, _s, onDone: _reload), child: Text(t('newConv')))))),
                if (isNotes && items.any((n) => (n as Map<String, dynamic>)['readAt'] == null))
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Align(alignment: AlignmentDirectional.centerStart, child: TextButton(onPressed: _markAll, child: Text(t('notifMarkAll')))))),
                if (items.isEmpty) PageIn(child: FlowEmpty(isNotes ? t('notifEmpty') : _current == _View.messages ? t('inboxEmpty') : t('empty'))),
                for (final raw in items)
                  PageIn(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s3),
                      child: _current == _View.messages
                          ? ConversationCard(conv: raw as Map<String, dynamic>, t: t, onTap: () => Navigator.of(context).push(flowRoute((_) => ThreadScreen(session: _s, id: raw['id'] as String, peer: '${raw['peer_name']}'))).then((_) => _reload()))
                          : isNotes
                          ? _NoteCard(note: raw as Map<String, dynamic>, t: t, onTap: () => _openNote(raw))
                          : _DocCard(doc: raw as Map<String, dynamic>, t: t, onTap: () => _openDoc(raw['id'] as String)),
                    ),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }

  void _openDoc(String id) => Navigator.of(context).push(flowRoute((_) => DocumentScreen(session: _s, id: id))).then((_) => _reload());

  Future<void> _openNote(Map<String, dynamic> n) async {
    if (n['readAt'] == null) {
      try { await _s.api.post('/notifications/${n['id']}/read', {}); } catch (_) {}
    }
    final event = '${n['event']}';
    if (event.startsWith('access_')) _loadMe();
    final doc = n['documentId'];
    if (doc is String) { _openDoc(doc); } else { _reload(); }
  }

  Future<void> _markAll() async {
    try { await _s.api.post('/notifications/read-all', {}); } catch (_) {}
    _reload();
  }

  Widget _drawer(Strings t) {
    final name = '${_me?['fullName'] ?? ''}';
    final roles = ((_me?['roles'] as List<dynamic>?) ?? const []).map((r) => t('role.$r')).join(' · ');
    Widget item(IconData icon, String label, {int? badge, required bool active, required VoidCallback onTap}) => Padding(
          padding: const EdgeInsets.only(bottom: Tk.s1),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () { Navigator.of(context).pop(); onTap(); },
            child: Container(
              height: Tk.control,
              padding: const EdgeInsets.symmetric(horizontal: Tk.s3),
              decoration: BoxDecoration(color: active ? Tk.surfaceHover : null, borderRadius: BorderRadius.circular(Tk.rMd)),
              child: Row(children: [
                Icon(icon, size: 18, color: active ? Tk.text : Tk.muted),
                const SizedBox(width: Tk.s3),
                Expanded(child: Text(label, style: flowText(Tk.tSm, w: active ? FontWeight.w600 : FontWeight.w500, color: active ? Tk.text : Tk.muted))),
                if (badge != null && badge > 0) _CountBadge(badge),
              ]),
            ),
          ),
        );
    Widget group(String label) => Padding(padding: const EdgeInsets.fromLTRB(Tk.s3, Tk.s4, Tk.s3, Tk.s2), child: Text(label, style: flowText(Tk.tXs, w: FontWeight.w600, color: Tk.subtle)));
    return Drawer(
      width: 288,
      backgroundColor: Tk.surface,
      shape: const RoundedRectangleBorder(),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(Tk.s4),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [const FlowLogo(size: 36), const SizedBox(width: Tk.s3), Text(t('appName'), style: flowText(Tk.tLg, w: FontWeight.w600))]),
            Expanded(
              child: ListView(padding: EdgeInsets.zero, children: [
                group(t('navDesk')),
                item(LucideIcons.house, t('navHome'), active: _current == _View.home, onTap: () => _open(_View.home)),
                item(LucideIcons.fileText, t('navMine'), badge: _mineTotal, active: _current == _View.mine, onTap: () => _open(_View.mine)),
                if (_approver && _me?['effective']?['visibility.pipeline'] != false) item(LucideIcons.squareCheck, t('navApprovals'), badge: _inboxTotal, active: _current == _View.approvals, onTap: () => _open(_View.approvals)),
                if (_approver) item(LucideIcons.files, t('navAll'), active: _current == _View.all, onTap: () => _open(_View.all)),
                if (_me?['effective']?['tracking'] == true) item(LucideIcons.route, t('navTracking'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => TrackingScreen(session: _s, onOpenDoc: _openDoc, sites: _sites)))),
                if (_me?['effective']?['archive'] == true) item(LucideIcons.archive, t('navArchive'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => ArchiveScreen(session: _s, crossSearch: _me?['effective']?['archiveCrossSearch'] == true, onOpenDoc: _openDoc, sites: _sites, canUpload: _me?['effective']?['archiveUpload'] == true, canManage: _me?['effective']?['archiveManage'] == true, canDelete: _me?['effective']?['archiveDelete'] == true)))),
                if (_me?['effective']?['viewAudit'] == true) item(LucideIcons.scrollText, t('navAudit'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => AuditScreen(session: _s)))),
                if (_me?['effective']?['manageDelegations'] == true || _me?['effective']?['delegations.selfRequest'] == true) item(LucideIcons.userCheck, t('navDelegations'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => DelegationsScreen(session: _s, myId: _me?['id'] as String?, myName: '${_me?['fullName'] ?? ''}', canManage: _me?['effective']?['manageDelegations'] == true)))),
                if (_me?['effective']?['security.ownAudit'] == true) item(LucideIcons.history, t('g.navActivity'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => MyActivityScreen(session: _s)))),
                if (_me?['effective']?['manageAccess'] == true) item(LucideIcons.shieldCheck, t('navAccess'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => AccessScreen(session: _s)))),
                if (_me?['effective']?['manageAccess'] == true || _me?['effective']?['manageUserRoles'] == true) item(LucideIcons.userPlus, t('navAccessRequests'), badge: _reqPending, active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => AccessRequestsScreen(session: _s)))),
                if (_me?['effective']?['manageUserRoles'] == true || _me?['effective']?['users.suspend'] == true || _me?['effective']?['users.resetPassword'] == true || _me?['effective']?['security.sessions'] == true) item(LucideIcons.users, t('navUsers'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => UsersScreen(session: _s, myId: _me?['id'] as String?, eff: (_me?['effective'] as Map<String, dynamic>?) ?? const {}, roleCatalog: (((_me?['catalog'] as Map<String, dynamic>?)?['roles'] as List<dynamic>?) ?? const ['standard_user', 'dept_manager', 'factory_manager', 'accounts_admin', 'accountant', 'accounts_supervisor', 'accounts_manager', 'treasury_officer', 'finance_manager', 'treasury_manager', 'purchasing_manager', 'purchasing_officer', 'system_admin']).cast<String>())))),
                if (_me?['effective']?['manageSites'] == true) item(LucideIcons.factory, t('navFactories'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => FactoriesScreen(session: _s)))),
                if (_me?['effective']?['manageDocuments'] == true) item(LucideIcons.fileCog, t('navDocTypes'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => DocTypesScreen(session: _s)))),
                group(t('navSupport')),
                if (_me?['effective']?['communication.dm'] != false) item(LucideIcons.mail, t('inboxTitle'), badge: _dmUnread, active: _current == _View.messages, onTap: () => _open(_View.messages)),
                item(LucideIcons.bell, t('navNotifications'), badge: _unread, active: _current == _View.notifications, onTap: () => _open(_View.notifications)),
                group(t('navSettings')),
                item(LucideIcons.userCog, t('navAccount'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => AccountScreen(session: _s)))),
                item(LucideIcons.bellRing, t('navNotifPrefs'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => NotificationPrefsScreen(session: _s)))),
              ]),
            ),
            const Divider(height: Tk.s6),
            Align(alignment: AlignmentDirectional.centerStart, child: LangPill(label: t('language'), onPressed: () { Navigator.of(context).pop(); _s.onLanguage(); })),
            const SizedBox(height: Tk.s3),
            Row(children: [
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: flowText(Tk.tSm, w: FontWeight.w600)),
                if (roles.isNotEmpty) Text(roles, maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tXs, color: Tk.muted)),
              ])),
              const SizedBox(width: Tk.s2),
              RoundIconButton(icon: LucideIcons.logOut, tooltip: t('signOut'), onPressed: () async { await _s.api.logout(); _s.onSignedOut(); }),
            ]),
          ]),
        ),
      ),
    );
  }
}

/// Filled round "+" for creating a document, shown only to accounts the server lets create one.
class NewButton extends StatelessWidget {
  const NewButton({super.key, required this.tooltip, required this.onPressed});
  final String tooltip;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => Tooltip(
        message: tooltip,
        child: GestureDetector(
          onTap: onPressed,
          child: Container(width: Tk.control, height: Tk.control, decoration: const BoxDecoration(shape: BoxShape.circle, color: Tk.inverseBg), child: const Icon(LucideIcons.plus, size: 20, color: Tk.inverseText)),
        ),
      );
}

class _CountBadge extends StatelessWidget {
  const _CountBadge(this.count);
  final int count;
  @override
  Widget build(BuildContext context) => Container(
        constraints: const BoxConstraints(minWidth: 20),
        height: 20,
        padding: const EdgeInsets.symmetric(horizontal: 6),
        alignment: Alignment.center,
        decoration: BoxDecoration(color: Tk.danger, borderRadius: BorderRadius.circular(999)),
        child: Text(count > 99 ? '99+' : '$count', textDirection: TextDirection.ltr, style: flowText(11, w: FontWeight.w600, color: Colors.white)),
      );
}

class _Bell extends StatelessWidget {
  const _Bell({required this.count, required this.tooltip, required this.onPressed});
  final int count;
  final String tooltip;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => Stack(clipBehavior: Clip.none, children: [
        RoundIconButton(icon: LucideIcons.bell, tooltip: tooltip, onPressed: onPressed),
        if (count > 0) PositionedDirectional(top: -4, end: -4, child: _CountBadge(count)),
      ]);
}

class _NoteCard extends StatelessWidget {
  const _NoteCard({required this.note, required this.t, required this.onTap});
  final Map<String, dynamic> note;
  final Strings t;
  final VoidCallback onTap;
  String _text() {
    final event = '${note['event']}';
    final p = (note['payload'] as Map<String, dynamic>?) ?? const {};
    final template = t('ev.$event');
    if (template == 'ev.$event') return event;
    final type = '${p['typeCode'] ?? ''}';
    final types = ((p['typeCodes'] as List<dynamic>?) ?? const []).map((c) => t('type.$c')).join(', ');
    return template
        .replaceAll('{type}', type.isEmpty ? '' : t('type.$type'))
        .replaceAll('{sender}', '${p['senderName'] ?? ''}')
        .replaceAll('{excerpt}', '${p['excerpt'] ?? ''}')
        .replaceAll('{hours}', '${p['hours'] ?? ''}')
        .replaceAll('{step}', '${p['step'] ?? ''}')
        .replaceAll('{types}', types)
        .replaceAll('{note}', '${p['note'] ?? ''}')
        .replaceAll('{title}', '${p['title'] ?? ''}')
        .replaceAll('{from}', '${p['from'] ?? ''}')
        .replaceAll('{reason}', '${p['reason'] ?? ''}')
        .replaceAll('{endsAt}', '${p['endsAt'] ?? ''}'.split('T').first);
  }

  @override
  Widget build(BuildContext context) {
    final unread = note['readAt'] == null;
    return FlowCard(
      onTap: onTap,
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(padding: const EdgeInsetsDirectional.only(top: 6, end: Tk.s3), child: Container(width: 8, height: 8, decoration: BoxDecoration(shape: BoxShape.circle, color: unread ? Tk.info : Colors.transparent))),
        Expanded(child: Text(_text(), style: flowText(Tk.tSm, w: unread ? FontWeight.w600 : FontWeight.w400, color: unread ? Tk.text : Tk.muted, height: 1.5))),
      ]),
    );
  }
}

class _DocCard extends StatelessWidget {
  const _DocCard({required this.doc, required this.t, required this.onTap});
  final Map<String, dynamic> doc;
  final Strings t;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final status = doc['status'] as String;
    return FlowCard(
      onTap: onTap,
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(doc['number'] as String, textDirection: TextDirection.ltr, style: flowText(Tk.tMd, w: FontWeight.w600)),
            const SizedBox(height: Tk.s1),
            Text('${doc['summary']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
            const SizedBox(height: Tk.s3),
            FlowBadge(t(status), tone: statusTone(status)),
          ]),
        ),
        const SizedBox(width: Tk.s3),
        Padding(padding: const EdgeInsets.only(top: 2), child: Icon(t.isAr ? LucideIcons.chevronLeft : LucideIcons.chevronRight, size: 18, color: Tk.subtle)),
      ]),
    );
  }
}

class DocumentScreen extends StatefulWidget {
  const DocumentScreen({super.key, required this.session, required this.id});
  final Session session;
  final String id;
  @override
  State<DocumentScreen> createState() => _DocumentScreenState();
}

class _DocumentScreenState extends State<DocumentScreen> {
  Map<String, dynamic> _eff = const {};
  late Future<_Detail> _detail = _load();

  Future<_Detail> _load() async {
    final api = widget.session.api;
    final me = await api.getMap('/me');
    final eff = (me['effective'] as Map<String, dynamic>?) ?? const {};
    _eff = eff;
    final doc = await api.getMap('/documents/${widget.id}');
    Map<String, dynamic>? paper;
    List<dynamic>? trail;
    // Shown only when the account holds the capability; the server enforces it too.
    if (eff['tracking'] == true) {
      try { paper = await api.getMap('/tracking/documents/${widget.id}/paper'); } on ApiException { paper = null; }
      try { trail = (await api.getMap('/tracking/documents/${widget.id}/trail'))['events'] as List<dynamic>; } on ApiException { trail = null; }
    }
    return _Detail(doc, paper, trail, eff['trackingPaper'] == true, eff);
  }

  Future<void> _approve(Map<String, dynamic> doc) async {
    final t = widget.session.strings;
    final ok = await showDialog<bool>(context: context, builder: (c) => AlertDialog(title: Text(t('approveTitle')), content: Text(t('approveBody')), actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))), FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('approve')))]));
    if (ok != true) return;
    try {
      await widget.session.api.post('/documents/${widget.id}/approve', {'version': doc['version']});
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t('approved'))));
    } catch (e) {
      final message = e is ApiException && e.status == 409 ? t('changed') : failureText(t, e);
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
    }
    setState(() => _detail = _load());
  }

  Future<void> _run(Future<void> Function() job, String okKey, {bool pop = false}) async {
    final t = widget.session.strings;
    try {
      await job();
      if (!mounted) return;
      gToast(context, t(okKey));
      if (pop) { Navigator.of(context).pop(); return; }
    } catch (e) {
      if (mounted) gToast(context, failureText(t, e));
    }
    if (mounted) setState(() { _detail = _load(); });
  }

  Future<void> _forward() async {
    final t = widget.session.strings;
    final id = await pickPerson(context, widget.session, title: t('g.forwardTitle'));
    if (id == null) return;
    await _run(() => widget.session.api.post('/documents/${widget.id}/forward', {'userId': id}), 'g.forwarded');
  }

  Future<void> _reassign(Map<String, dynamic> doc) async {
    final t = widget.session.strings;
    final id = await pickPerson(context, widget.session, title: t('g.reassignTitle'));
    if (id == null) return;
    await _run(() => widget.session.api.post('/documents/${widget.id}/reassign', {'version': doc['version'], 'userId': id}), 'g.reassigned');
  }

  Future<void> _deleteDraft(Map<String, dynamic> doc) async {
    final t = widget.session.strings;
    if (!await confirmDialog(context, t, icon: LucideIcons.trash2, title: t('g.deleteTitle'), body: t('g.deleteBody'), danger: true)) return;
    await _run(() => widget.session.api.delete('/documents/${widget.id}?version=${doc['version']}'), 'g.deleted', pop: true);
  }

  Future<void> _breakGlass() async {
    final t = widget.session.strings;
    final r = await askFields(context, t, icon: LucideIcons.triangleAlert, title: t('g.glassTitle'), body: t('g.glassBody'), labels: ['${t('g.reason')} (${t('g.reasonHint')})'], minLen: 10);
    if (r == null) return;
    await _run(() async { await widget.session.api.postMap('/documents/${widget.id}/break-glass', {'reason': r[0]}); }, 'g.glassOpened');
  }

  Future<void> _transfer() async {
    final t = widget.session.strings;
    final id = await pickPerson(context, widget.session, title: t('g.transferTitle'));
    if (id == null) return;
    await _run(() => widget.session.api.post('/tracking/documents/${widget.id}/transfer', {'userId': id}), 'g.transferred');
  }

  Future<void> _remind() async {
    final t = widget.session.strings;
    try {
      final r = await widget.session.api.postMap('/tracking/documents/${widget.id}/remind', {});
      if (mounted) gToast(context, t('g.reminded').replaceAll('{count}', '${r['sent'] ?? 0}'));
    } catch (e) {
      if (mounted) gToast(context, failureText(t, e));
    }
  }

  String _holders(List<dynamic> holders, Strings t) => holders
      .map((h) {
        final m = h as Map<String, dynamic>;
        final name = Strings.iso(m['name'] as String);
        final on = m['onBehalfOfName'] as String?;
        return on == null ? name : '$name (${t('onBehalf')} ${Strings.iso(on)})';
      })
      .join(t.isAr ? '، ' : ', ');

  /// Records who holds the paper original and where it is. tracking.paper accounts only; the server enforces it too.
  Future<void> _editPaper(Map<String, dynamic> paper) async {
    final t = widget.session.strings;
    final holder = TextEditingController(text: '${paper['holder'] ?? ''}');
    final location = TextEditingController(text: '${paper['location'] ?? ''}');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('paperTitle')),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          FlowField(label: t('paperHolder'), controller: holder, rtlAware: true),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('paperLocation'), controller: location, rtlAware: true),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))),
          FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('save'))),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.session.api.put('/tracking/documents/${widget.id}/paper', {'holder': holder.text.trim().isEmpty ? null : holder.text.trim(), 'location': location.text.trim().isEmpty ? null : location.text.trim()});
      if (mounted) { ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t('paperSaved')))); setState(() { _detail = _load(); }); }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failureText(t, e))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.session.strings;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: 'Back', onPressed: () => Navigator.of(context).maybePop()),
        actions: [LangPill(label: t('language'), onPressed: widget.session.onLanguage)],
      ),
      body: FutureBuilder<_Detail>(
        future: _detail,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return ListView(padding: const EdgeInsets.all(Tk.s4), children: const [FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Skeleton(width: 160, height: 24), SizedBox(height: Tk.s3), Skeleton(), SizedBox(height: Tk.s2), Skeleton(width: 220)]))]);
          }
          if (snap.hasError) {
            final forbidden = snap.error is ApiException && (snap.error as ApiException).status == 403;
            return ListView(padding: const EdgeInsets.all(Tk.s4), children: [
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted)),
                // Emergency access: shown only with security.breakGlass; the reason is required and logged.
                if (forbidden && _eff['security.breakGlass'] == true) ...[
                  const SizedBox(height: Tk.s3),
                  ActionTile(icon: LucideIcons.triangleAlert, label: t('g.glassOpen'), danger: true, onTap: _breakGlass),
                ],
              ])),
            ]);
          }
          final d = snap.data!;
          final doc = d.doc;
          final where = doc['where'] as Map<String, dynamic>?;
          final actions = (doc['actions'] as Map<String, dynamic>?) ?? const {};
          final status = doc['status'] as String;
          final cards = <Widget>[
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: Text(doc['number'] as String, style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.15, letter: -0.48), textDirection: TextDirection.ltr, textAlign: t.isAr ? TextAlign.right : TextAlign.left)),
              FlowBadge(t(status), tone: statusTone(status)),
            ]),
            Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text('${doc['summary']}', style: flowText(Tk.tSm, color: Tk.muted, height: 1.5))),
            const SizedBox(height: Tk.s4),
            FlowCard(child: Column(children: [
              _Row(t('status'), t(status)),
              _Row(t('amount'), Strings.ltr('${doc['amount']} ${doc['currency']}')),
              _Row(t('creator'), Strings.iso('${doc['creatorName']}')),
              _Row(t('stage'), Strings.ltr('${doc['currentStep']} / ${(doc['workflowSteps'] as List?)?.length ?? ''}')),
            ])),
            if (where != null)
              _Section(t('whereNow'), LucideIcons.mapPin, [
                Text('${t('stageN')} ${where['step']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
                const SizedBox(height: Tk.s1),
                Text((where['holders'] as List).isEmpty ? t('noHolder') : '${t('heldBy')} ${_holders(where['holders'] as List, t)}', style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
              ]),
            if (d.paper != null)
              _Section(t('paperTitle'), LucideIcons.fileText, [
                if (d.canPaper) Align(alignment: AlignmentDirectional.centerEnd, child: TextButton(onPressed: () => _editPaper(d.paper!), child: Text(d.paper!['holder'] == null && d.paper!['location'] == null ? t('paperRecord') : t('paperEdit')))),
                if (d.paper!['holder'] == null && d.paper!['location'] == null) Text(t('paperNone'), style: flowText(Tk.tSm, color: Tk.muted)),
                if (d.paper!['holder'] != null) Text('${t('paperHolder')}: ${Strings.iso(d.paper!['holder'] as String)}', style: flowText(Tk.tSm, height: 1.6)),
                if (d.paper!['location'] != null) Text('${t('paperLocation')}: ${Strings.iso(d.paper!['location'] as String)}', style: flowText(Tk.tSm, height: 1.6)),
              ]),
            if (d.trail != null)
              _Section(t('trail'), LucideIcons.history, [for (final e in d.trail!) Padding(padding: const EdgeInsets.only(bottom: Tk.s1), child: Text('${t('kind.${(e as Map<String, dynamic>)['kind']}')} · ${t('stageN')} ${e['step']}', style: flowText(Tk.tSm, height: 1.5)))]),
            if (d.eff['documents.forward'] == true || actions['forward'] == true || actions['reassign'] == true || actions['delete'] == true || (d.eff['files.downloadBulk'] == true && d.eff['files.download'] == true) || (d.paper != null && (d.eff['tracking.transfer'] == true || d.eff['tracking.reminders'] == true)))
              FlowCard(child: Column(children: [
                if (actions['forward'] == true) ActionTile(icon: LucideIcons.share2, label: t('g.forward'), onTap: _forward),
                if (actions['reassign'] == true) ActionTile(icon: LucideIcons.arrowLeftRight, label: t('g.reassign'), onTap: () => _reassign(doc)),
                if (d.eff['files.downloadBulk'] == true && d.eff['files.download'] == true) ActionTile(icon: LucideIcons.download, label: t('g.downloadAll'), onTap: () => downloadZip(context, widget.session, widget.id, '${doc['number']}')),
                if (d.paper != null && d.eff['tracking.transfer'] == true) ActionTile(icon: LucideIcons.handshake, label: t('g.transfer'), onTap: _transfer),
                if (d.paper != null && d.eff['tracking.reminders'] == true) ActionTile(icon: LucideIcons.bell, label: t('g.remind'), onTap: _remind),
                if (actions['delete'] == true) ActionTile(icon: LucideIcons.trash2, label: t('g.deleteDraft'), danger: true, onTap: () => _deleteDraft(doc)),
              ])),
            if (actions['approve'] == true)
              Padding(
                padding: const EdgeInsets.only(top: Tk.s4),
                child: DecoratedBox(
                  decoration: BoxDecoration(borderRadius: BorderRadius.circular(Tk.rMd), boxShadow: Tk.shadowPill),
                  child: FilledButton.icon(onPressed: () => _approve(doc), icon: const Icon(LucideIcons.check, size: 16), label: Text(t('approve'))),
                ),
              ),
          ];
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [for (final c in cards) PageIn(child: c)]);
        },
      ),
    );
  }
}

class _Detail {
  final Map<String, dynamic> eff;
  _Detail(this.doc, this.paper, this.trail, this.canPaper, this.eff);
  final Map<String, dynamic> doc;
  final Map<String, dynamic>? paper;
  final List<dynamic>? trail;
  final bool canPaper;
}

class _Row extends StatelessWidget {
  const _Row(this.label, this.value);
  final String label;
  final String value;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: Tk.s1),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SizedBox(width: 110, child: Text(label, style: flowText(Tk.tSm, color: Tk.muted))),
          Expanded(child: Text(value, style: flowText(Tk.tSm))),
        ]),
      );
}

class _Section extends StatelessWidget {
  const _Section(this.title, this.icon, this.children);
  final String title;
  final IconData icon;
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: Tk.s4),
        child: SizedBox(
          width: double.infinity,
          child: FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [CardTitle(title, icon: icon), ...children])),
        ),
      );
}
