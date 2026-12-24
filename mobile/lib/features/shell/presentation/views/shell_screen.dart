import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_modules_screen.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen.dart';
import 'package:flow_mobile/features/messages/presentation/views/messages_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/access_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_types_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens.dart';
import 'package:flow_mobile/features/tracking/presentation/views/tracking_screen.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet.dart';
import 'package:flow_mobile/features/shell/presentation/widgets/shell_widgets.dart';
import 'package:flow_mobile/features/push/push_service.dart';

/// The app shell, same structure as the web phone shell: topbar with menu, bell and language, a drawer with the desk and support groups, a user box and sign-out.
class DocumentsScreen extends StatelessWidget {
  const DocumentsScreen({super.key, this.now});

  /// Clock for the home greeting; tests inject a fixed time. Defaults to the real clock.
  final DateTime Function()? now;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => ShellCubit(context.read<ShellRepository>(), context.read<ProfileRepository>()),
        child: _ShellView(now: now),
      );
}

class _ShellView extends StatefulWidget {
  const _ShellView({this.now});

  final DateTime Function()? now;
  @override
  State<_ShellView> createState() => _ShellViewState();
}

class _ShellViewState extends State<_ShellView> {
  final _scaffold = GlobalKey<ScaffoldState>();
  final _search = TextEditingController();

  /// Pending role guides, badged on the drawer's Guide row. Read once per
  /// account signature; the Guide itself acks them as tutorials complete.
  int _guideBadge = 0;
  String? _guideCheckedFor;

  PushService? _push;

  @override
  void initState() {
    super.initState();
    // A tapped outside-app notification lands here: the document it names,
    // or the notifications list. The cold-start tap is read now that the
    // shell (and the sign-in behind it) exists.
    _push = context.read<PushService>();
    _push!.pendingTarget.addListener(_openPushTarget);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _push?.loadInitialTarget();
      _openPushTarget();
    });
  }

  @override
  void dispose() {
    _push?.pendingTarget.removeListener(_openPushTarget);
    super.dispose();
  }

  void _openPushTarget() {
    final target = _push?.pendingTarget.value;
    if (target == null || !mounted) return;
    _push!.pendingTarget.value = null;
    final documentId = target.documentId;
    if (documentId != null) {
      _openDoc(documentId);
    } else {
      _open(ShellView.notifications);
    }
  }

  ShellCubit get _cubit => context.read<ShellCubit>();
  ShellState get _st => _cubit.state;
  Map<String, dynamic>? get _me => _st.me;
  bool get _approver => _st.approver;
  ShellView get _current => _st.view;
  List<Map<String, dynamic>> get _sites => _st.sites;
  List<Map<String, dynamic>> get _types => _st.types;

  void _checkGuideBadge() {
    final me = _me;
    if (me == null) return;
    final signature = '${me['id']}:${me['roles']}';
    if (_guideCheckedFor == signature) return;
    _guideCheckedFor = signature;
    context.read<ProfileRepository>().guideState().then((guides) {
      if (!mounted) return;
      final pending =
          (guides['pendingGuideRoles'] as List<dynamic>? ?? const []).length;
      if (pending != _guideBadge) setState(() => _guideBadge = pending);
    }).catchError((Object _) {
      // No guide state on this server: no badge, the Guide still works.
    });
  }

  Future<void> _newDocument() async {
    final id = await Navigator.of(context).push<String>(flowRoute((_) => NewDocumentScreen(types: _types, sites: _sites, canOnBehalf: _me?['effective']?['documents.createOnBehalf'] == true, ownerId: _me?['id'] as String?)));
    if (id == null || !mounted) return;
    _reload();
    _openDoc(id);
  }

  void _open(ShellView v) {
    if (v != _current) _search.clear();
    _cubit.open(v);
  }

  void _reload() => _cubit.reload();

  String _title(Strings t) => switch (_current) {
        ShellView.home => t('navHome'),
        ShellView.mine => t('navMine'),
        ShellView.all => t('navAll'),
        ShellView.approvals => t('navApprovals'),
        ShellView.notifications => t('navNotifications'),
        ShellView.messages => t('inboxTitle'),
      };

  @override
  Widget build(BuildContext context) => BlocBuilder<ShellCubit, ShellState>(builder: (context, state) => _page(context, state));

  Widget _page(BuildContext context, ShellState state) {
    final t = context.watch<LocaleCubit>().state;
    final counts = state.counts;
    WidgetsBinding.instance.addPostFrameCallback((_) => _checkGuideBadge());
    return Scaffold(
      key: _scaffold,
      drawer: _drawer(t, state),
      appBar: FlowTopBar(
        leading: RoundIconButton(icon: LucideIcons.menu, tooltip: t('menu'), onPressed: () => _scaffold.currentState?.openDrawer()),
        actions: [
          if (_types.isNotEmpty && _sites.isNotEmpty && _me?['effective']?['documents.create'] != false) NewButton(tooltip: t('newBtn'), onPressed: _newDocument),
          ShellBell(count: counts.unread, tooltip: t('navNotifications'), onPressed: () => _open(ShellView.notifications)),
        ],
      ),
      body: FlowContent(child: _current == ShellView.home
          ? HomeView(
              key: ValueKey('${_me != null}-${_cubit.activeSite}'),
              now: widget.now,
              me: _me,
              approver: _approver,
              sites: _sites,
              onSite: () => setState(() {}),
              onOpenDoc: _openDoc,
              onGo: (v) => _open(switch (v) { 'approvals' => ShellView.approvals, _ => ShellView.mine }),
            )
          : Builder(
        builder: (context) {
          final listState = state.items;
          if (listState is ResourceLoading<List<Map<String, dynamic>>>) {
            return ListView(padding: EdgeInsets.all(context.pagePad), children: [
              const Padding(padding: EdgeInsets.only(bottom: Tk.s3), child: FlowCard(child: Center(child: FlowLoading(size: 64)))),
            ]);
          }
          if (listState is ResourceFailed<List<Map<String, dynamic>>>) return Padding(padding: EdgeInsets.all(context.pagePad), child: FlowFailed(message: listState.failure.sentence(t), onRetry: _reload, retryLabel: t('retry')));
          final items = (listState as ResourceLoaded<List<Map<String, dynamic>>>).data;
          final isNotes = _current == ShellView.notifications;
          return FlowRefreshIndicator(
            onRefresh: _cubit.reload,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: EdgeInsets.fromLTRB(context.pagePad, Tk.s5, context.pagePad, Tk.s8),
              children: [
                PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: Text(_title(t), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)))),
                if (_sites.length > 1 && (_current == ShellView.mine || _current == ShellView.all || _current == ShellView.approvals))
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: DropdownButton<String?>(
                    isExpanded: true,
                    value: _cubit.activeSite,
                    hint: Text(t('factory')),
                    items: [DropdownMenuItem(value: null, child: Text(t('allFactories'))), for (final si in _sites) DropdownMenuItem(value: '${si['id']}', child: Text('${si['code'] ?? si['nameEn']}'))],
                    onChanged: (v) { _cubit.activeSite = v; _reload(); },
                  ))),
                if (_current == ShellView.mine || _current == ShellView.all) ...[
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: FlowField(label: t('search'), controller: _search, rtlAware: true, onSubmitted: _cubit.search))),
                  PageIn(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s4),
                      child: LayoutBuilder(builder: (context, box) {
                        final statusPicker = FlowPicker(
                          label: t('common.status'),
                          placeholder: t('common.all'),
                          value: _st.status.isEmpty ? null : _st.status,
                          options: () => {'': t('common.all'), for (final c in const ['DRAFT', 'IN_REVIEW', 'RETURNED', 'RETURNED_TO_ADMIN', 'AT_PURCHASING', 'APPROVED', 'PAID', 'CANCELLED']) c: t(c)},
                          onChanged: (v) => _cubit.filter(status: v),
                        );
                        final typePicker = FlowPicker(
                          label: t('common.type'),
                          placeholder: t('common.all'),
                          value: _st.type.isEmpty ? null : _st.type,
                          options: () => {'': t('common.all'), for (final ty in _types) '${ty['code']}': '${t.isAr ? ty['nameAr'] ?? ty['nameEn'] : ty['nameEn'] ?? ty['nameAr'] ?? ty['code']}'},
                          onChanged: (v) => _cubit.filter(type: v),
                        );
                        if (box.maxWidth < 360) {
                          return Column(children: [statusPicker, const SizedBox(height: Tk.s3), typePicker]);
                        }
                        return Row(children: [Expanded(child: statusPicker), const SizedBox(width: Tk.s3), Expanded(child: typePicker)]);
                      }),
                    ),
                  ),
                  PageIn(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s4),
                      child: Row(children: [
                        Expanded(child: FlowPicker(
                          label: t('documents.sortLabel'),
                          placeholder: t('documents.sortUpdated'),
                          value: _st.sort.isEmpty ? null : _st.sort,
                          options: () => {'updated': t('documents.sortUpdated'), 'waiting': t('documents.sortWaiting')},
                          onChanged: (v) => _cubit.filter(sort: v),
                        )),
                      ]),
                    ),
                  ),
                  PageIn(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s4),
                      child: Row(children: [
                        OutlinedButton.icon(
                          onPressed: () => documentFiltersSheet(context),
                          icon: const Icon(LucideIcons.slidersHorizontal, size: 16),
                          label: Text(t('documents.moreFilters')),
                        ),
                        if (_st.filters.values.any((v) => v.isNotEmpty)) ...[
                          const SizedBox(width: Tk.s3),
                          TextButton(onPressed: _cubit.clearFilters, child: Text(t('documents.clearFilters'))),
                        ],
                      ]),
                    ),
                  ),
                ],
                if (isNotes && _me?['effective']?['communication.announce'] == true)
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Align(alignment: AlignmentDirectional.centerStart, child: FilledButton.icon(onPressed: () => announceSheet(context), icon: const Icon(LucideIcons.megaphone, size: 16), label: Text(t('g.announce')))))),
                if (_current == ShellView.messages)
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(onPressed: () => startConversation(context, onDone: _reload), child: Text(t('newConv')))))),
                if (isNotes && items.any((n) => n['readAt'] == null))
                  PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Align(alignment: AlignmentDirectional.centerStart, child: TextButton(onPressed: _cubit.markAllRead, child: Text(t('notifMarkAll')))))),
                if (items.isEmpty) PageIn(child: FlowEmpty(isNotes ? t('notifEmpty') : _current == ShellView.messages ? t('inboxEmpty') : t('empty'))),
                for (final raw in items)
                  PageIn(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s3),
                      child: _current == ShellView.messages
                          ? ConversationCard(conv: raw, t: t, onTap: () => Navigator.of(context).push(flowRoute((_) => ThreadScreen(id: raw['id'] as String, peer: '${raw['peer_name']}'))).then((_) => _reload()))
                          : isNotes
                          ? NoteCard(note: raw, t: t, onTap: () => _openNote(raw))
                          : DocCard(doc: raw, t: t, onTap: () => _openDoc(raw['id'] as String)),
                    ),
                  ),
              ],
            ),
          );
        },
      )),
    );
  }

  void _openDoc(String id) => Navigator.of(context).push(flowRoute((_) => DocumentScreen(id: id))).then((_) => _reload());

  Future<void> _openNote(Map<String, dynamic> n) async {
    await _cubit.openNotification(n);
    if (!mounted) return;
    // A granted role/capability notification opens the Guide, where the new
    // grant is explained step by step.
    final payload = n['payload'];
    if (payload is Map && payload['kind'] == 'role_guide') {
      await Navigator.of(context).push(flowRoute((_) => const GuideScreen()));
      _guideCheckedFor = null;
      _reload();
      return;
    }
    final doc = n['documentId'];
    if (doc is String) { _openDoc(doc); } else { _reload(); }
  }

  Widget _drawer(Strings t, ShellState state) {
    final counts = state.counts;
    final name = '${_me?['fullName'] ?? ''}';
    final roles = ((_me?['roles'] as List<dynamic>?) ?? const []).map((r) => t('roles.$r')).join(' · ');
    Widget item(IconData icon, String label, {int? badge, required bool active, required VoidCallback onTap}) => Padding(
          padding: const EdgeInsets.only(bottom: Tk.s1),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () { Navigator.of(context).pop(); onTap(); },
            child: Container(
              constraints: const BoxConstraints(minHeight: Tk.control),
              padding: const EdgeInsets.symmetric(horizontal: Tk.s3),
              decoration: BoxDecoration(color: active ? Palette.surfaceHover : null, borderRadius: BorderRadius.circular(Tk.rMd)),
              child: Row(children: [
                Icon(icon, size: 18, color: active ? Palette.text : Palette.muted),
                const SizedBox(width: Tk.s3),
                Expanded(child: Text(label, style: flowText(Tk.tSm, w: active ? FontWeight.w600 : FontWeight.w500, color: active ? Palette.text : Palette.muted))),
                if (badge != null && badge > 0) CountBadge(badge),
              ]),
            ),
          ),
        );
    Widget group(String label) => Padding(padding: const EdgeInsets.fromLTRB(Tk.s3, Tk.s4, Tk.s3, Tk.s2), child: Text(label, style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.subtle)));
    return Drawer(
      width: context.drawerWidth,
      backgroundColor: Palette.surface,
      shape: const RoundedRectangleBorder(),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(Tk.s4),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [const FlowLogo(size: 36), const SizedBox(width: Tk.s3), Expanded(child: Text(t('appName'), maxLines: 1, overflow: TextOverflow.ellipsis, style: flowText(Tk.tLg, w: FontWeight.w600)))]),
            Expanded(
              child: ListView(padding: EdgeInsets.zero, children: [
                group(t('navDesk')),
                item(LucideIcons.house, t('navHome'), active: _current == ShellView.home, onTap: () => _open(ShellView.home)),
                item(LucideIcons.fileText, t('navMine'), badge: counts.mine, active: _current == ShellView.mine, onTap: () => _open(ShellView.mine)),
                if (_approver && _me?['effective']?['visibility.pipeline'] != false) item(LucideIcons.squareCheck, t('navApprovals'), badge: counts.inbox, active: _current == ShellView.approvals, onTap: () => _open(ShellView.approvals)),
                if (_approver) item(LucideIcons.files, t('navAll'), active: _current == ShellView.all, onTap: () => _open(ShellView.all)),
                if (_me?['effective']?['tracking'] == true) item(LucideIcons.route, t('navTracking'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => TrackingScreen(onOpenDoc: _openDoc, sites: _sites)))),
                if (_me?['effective']?['archive'] == true) item(LucideIcons.archive, t('navArchive'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => ArchiveScreen(crossSearch: _me?['effective']?['archiveCrossSearch'] == true, onOpenDoc: _openDoc, sites: _sites, canUpload: _me?['effective']?['archiveUpload'] == true, canManage: _me?['effective']?['archiveManage'] == true, canDelete: _me?['effective']?['archiveDelete'] == true)))),
                if (_me?['effective']?['etaInvoice'] == true) item(LucideIcons.landmark, t('nav.portal'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const PortalScreen()))),
                if (_me?['effective']?['integrations.ownAccount'] == true || _me?['effective']?['admin.integrations'] == true || _me?['effective']?['archive'] == true)
                  item(LucideIcons.plug, t('archive.tabNavision'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const NavisionModulesScreen()))),
                if (_me?['effective']?['viewAudit'] == true) item(LucideIcons.scrollText, t('navAudit'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const AuditScreen()))),
                if (_me?['effective']?['manageDelegations'] == true || _me?['effective']?['delegations.selfRequest'] == true) item(LucideIcons.userCheck, t('navDelegations'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => DelegationsScreen(myId: _me?['id'] as String?, myName: '${_me?['fullName'] ?? ''}', canManage: _me?['effective']?['manageDelegations'] == true)))),
                if (_me?['effective']?['security.ownAudit'] == true) item(LucideIcons.history, t('g.navActivity'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const MyActivityScreen()))),
                if (_me?['effective']?['manageAccess'] == true) item(LucideIcons.shieldCheck, t('navAccess'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const AccessScreen()))),
                if (_me?['effective']?['manageAccess'] == true || _me?['effective']?['manageUserRoles'] == true) item(LucideIcons.userPlus, t('navAccessRequests'), badge: counts.requests, active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const AccessRequestsScreen()))),
                if (_me?['effective']?['manageUserRoles'] == true || _me?['effective']?['users.suspend'] == true || _me?['effective']?['users.resetPassword'] == true || _me?['effective']?['security.sessions'] == true) item(LucideIcons.users, t('navUsers'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => UsersScreen(myId: _me?['id'] as String?, eff: (_me?['effective'] as Map<String, dynamic>?) ?? const {}, roleCatalog: (((_me?['catalog'] as Map<String, dynamic>?)?['roles'] as List<dynamic>?) ?? AppConfig.fallbackRoles).cast<String>(), roleDetails: (((_me?['catalog'] as Map<String, dynamic>?)?['roleDetails'] as List<dynamic>?) ?? AppConfig.fallbackRoleDetails).cast<Map<String, dynamic>>())))),
                if (_me?['effective']?['manageSites'] == true) item(LucideIcons.mapPin, t('navFactories'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const LocationsScreen()))),
                if (_me?['effective']?['manageDocuments'] == true) item(LucideIcons.fileCog, t('navDocTypes'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const DocTypesScreen()))),
                if (_me?['effective']?['admin.integrations'] == true || _me?['effective']?['integrations.ownAccount'] == true) item(LucideIcons.plug, t('navIntegrations'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const IntegrationsScreen()))),
                if (_me?['effective']?['dashboards'] == true) item(LucideIcons.chartColumn, t('navDashboards'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const DepartmentsScreen()))),
                if (_me?['effective']?['budgets'] == true || _me?['effective']?['dashboards'] == true) item(LucideIcons.wallet, t('budgetsTitle'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const BudgetsScreen()))),
                if (_me?['effective']?['admin.automations'] == true) ...[
                  group(t('automationTitle')),
                  item(LucideIcons.workflow, t('automationTabsWorkflows'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const AutomationWorkflowsScreen()))),
                  item(LucideIcons.playCircle, t('automationTabsRuns'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const AutomationRunsScreen()))),
                ],
                group(t('navSupport')),
                if (_me?['effective']?['communication.dm'] != false) item(LucideIcons.mail, t('inboxTitle'), badge: counts.messages, active: _current == ShellView.messages, onTap: () => _open(ShellView.messages)),
                item(LucideIcons.bell, t('navNotifications'), badge: counts.unread, active: _current == ShellView.notifications, onTap: () => _open(ShellView.notifications)),
                group(t('navSettings')),
                item(LucideIcons.bookOpen, t('navGuide'), badge: _guideBadge, active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const GuideScreen())).then((_) { _guideCheckedFor = null; })),
                item(LucideIcons.userCog, t('navAccount'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const AccountScreen()))),
                item(LucideIcons.bellRing, t('navNotifPrefs'), active: false, onTap: () => Navigator.of(context).push(flowRoute((_) => const NotificationPrefsScreen()))),
              ]),
            ),
            const Divider(height: Tk.s6),
            Align(alignment: AlignmentDirectional.centerStart, child: LangPill(label: t('language'), onPressed: () { Navigator.of(context).pop(); context.read<LocaleCubit>().toggle(); })),
            const SizedBox(height: Tk.s3),
            Row(children: [
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: flowText(Tk.tSm, w: FontWeight.w600)),
                if (roles.isNotEmpty) Text(roles, maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tXs, color: Palette.muted)),
              ])),
              const SizedBox(width: Tk.s2),
              RoundIconButton(icon: LucideIcons.logOut, tooltip: t('signOut'), onPressed: () async { final auth = context.read<AuthCubit>(); final push = context.read<PushService>(); await push.unregisterForLogout(); await _cubit.logout(); auth.signedOutExternally(); }),
            ]),
          ]),
        ),
      ),
    );
  }
}
