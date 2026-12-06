import 'package:material_ui/material_ui.dart';

import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../core/failure.dart';
import '../data/api_client.dart';
import '../presentation/access_requests/access_request_screens.dart';
import '../presentation/documents/document_screen.dart';
import 'admin.dart';
import '../presentation/archive/archive_screens.dart';
import '../presentation/common/dialogs.dart';
import '../presentation/home/home_screen.dart';
import '../presentation/messages/messages_screens.dart';
import '../presentation/documents/new_document_screen.dart';
import '../presentation/settings/settings_screens.dart';
import 'strings.dart';
import '../presentation/tracking/tracking_screen.dart';
import 'theme.dart';

class Session {
  Session(this.api, this.strings, this.onLanguage, this.onSignedOut);
  final ApiClient api;
  final Strings strings;
  final VoidCallback onLanguage;
  final VoidCallback onSignedOut;
}

/// The sentence a person reads when a request failed. Each cause has its own text.
String failureText(Strings t, Object error) => t(Failure.from(error).messageKey);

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
    final id = await Navigator.of(context).push<String>(flowRoute((_) => NewDocumentScreen(types: _types, sites: _sites, canOnBehalf: _me?['effective']?['documents.createOnBehalf'] == true)));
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
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Align(alignment: AlignmentDirectional.centerStart, child: FilledButton.icon(onPressed: () => announceSheet(context), icon: const Icon(LucideIcons.megaphone, size: 16), label: Text(t('g.announce')))))),
                if (_current == _View.messages)
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(onPressed: () => startConversation(context, onDone: _reload), child: Text(t('newConv')))))),
                if (isNotes && items.any((n) => (n as Map<String, dynamic>)['readAt'] == null))
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Align(alignment: AlignmentDirectional.centerStart, child: TextButton(onPressed: _markAll, child: Text(t('notifMarkAll')))))),
                if (items.isEmpty) PageIn(child: FlowEmpty(isNotes ? t('notifEmpty') : _current == _View.messages ? t('inboxEmpty') : t('empty'))),
                for (final raw in items)
                  PageIn(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s3),
                      child: _current == _View.messages
                          ? ConversationCard(conv: raw as Map<String, dynamic>, t: t, onTap: () => Navigator.of(context).push(flowRoute((_) => ThreadScreen(id: raw['id'] as String, peer: '${raw['peer_name']}'))).then((_) => _reload()))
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

  void _openDoc(String id) => Navigator.of(context).push(flowRoute((_) => DocumentScreen(id: id))).then((_) => _reload());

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
                if (_me?['effective']?['tracking'] == true) item(LucideIcons.route, t('navTracking'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => TrackingScreen(onOpenDoc: _openDoc, sites: _sites)))),
                if (_me?['effective']?['archive'] == true) item(LucideIcons.archive, t('navArchive'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => ArchiveScreen(crossSearch: _me?['effective']?['archiveCrossSearch'] == true, onOpenDoc: _openDoc, sites: _sites, canUpload: _me?['effective']?['archiveUpload'] == true, canManage: _me?['effective']?['archiveManage'] == true, canDelete: _me?['effective']?['archiveDelete'] == true)))),
                if (_me?['effective']?['viewAudit'] == true) item(LucideIcons.scrollText, t('navAudit'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const AuditScreen()))),
                if (_me?['effective']?['manageDelegations'] == true || _me?['effective']?['delegations.selfRequest'] == true) item(LucideIcons.userCheck, t('navDelegations'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => DelegationsScreen(myId: _me?['id'] as String?, myName: '${_me?['fullName'] ?? ''}', canManage: _me?['effective']?['manageDelegations'] == true)))),
                if (_me?['effective']?['security.ownAudit'] == true) item(LucideIcons.history, t('g.navActivity'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const MyActivityScreen()))),
                if (_me?['effective']?['manageAccess'] == true) item(LucideIcons.shieldCheck, t('navAccess'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => AccessScreen(session: _s)))),
                if (_me?['effective']?['manageAccess'] == true || _me?['effective']?['manageUserRoles'] == true) item(LucideIcons.userPlus, t('navAccessRequests'), badge: _reqPending, active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const AccessRequestsScreen()))),
                if (_me?['effective']?['manageUserRoles'] == true || _me?['effective']?['users.suspend'] == true || _me?['effective']?['users.resetPassword'] == true || _me?['effective']?['security.sessions'] == true) item(LucideIcons.users, t('navUsers'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => UsersScreen(session: _s, myId: _me?['id'] as String?, eff: (_me?['effective'] as Map<String, dynamic>?) ?? const {}, roleCatalog: (((_me?['catalog'] as Map<String, dynamic>?)?['roles'] as List<dynamic>?) ?? const ['standard_user', 'dept_manager', 'factory_manager', 'accounts_admin', 'accountant', 'accounts_supervisor', 'accounts_manager', 'treasury_officer', 'finance_manager', 'treasury_manager', 'purchasing_manager', 'purchasing_officer', 'system_admin']).cast<String>())))),
                if (_me?['effective']?['manageSites'] == true) item(LucideIcons.factory, t('navFactories'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => FactoriesScreen(session: _s)))),
                if (_me?['effective']?['manageDocuments'] == true) item(LucideIcons.fileCog, t('navDocTypes'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => DocTypesScreen(session: _s)))),
                group(t('navSupport')),
                if (_me?['effective']?['communication.dm'] != false) item(LucideIcons.mail, t('inboxTitle'), badge: _dmUnread, active: _current == _View.messages, onTap: () => _open(_View.messages)),
                item(LucideIcons.bell, t('navNotifications'), badge: _unread, active: _current == _View.notifications, onTap: () => _open(_View.notifications)),
                group(t('navSettings')),
                item(LucideIcons.userCog, t('navAccount'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const AccountScreen()))),
                item(LucideIcons.bellRing, t('navNotifPrefs'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const NotificationPrefsScreen()))),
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

