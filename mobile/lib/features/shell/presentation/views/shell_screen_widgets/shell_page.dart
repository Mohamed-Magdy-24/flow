import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen.dart';
import 'package:flow_mobile/features/messages/presentation/views/messages_screens.dart';
import 'package:flow_mobile/features/push/push_service.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_body.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_drawer.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_top_bar.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// The app shell, same structure as the web phone shell: topbar with
/// menu, bell and language, a drawer with the desk and support groups,
/// a user box and sign-out. This state owns only the scaffold, the
/// search text, the guide badge and the push target.
class ShellPage extends StatefulWidget {
  const ShellPage({super.key, this.now});

  /// Clock for the home greeting; tests inject a fixed time.
  final DateTime Function()? now;

  @override
  State<ShellPage> createState() => _ShellPageState();
}

class _ShellPageState extends State<ShellPage> {
  final _scaffold = GlobalKey<ScaffoldState>();
  final _search = TextEditingController();

  /// Pending role guides, badged on the drawer's Guide row. Read once
  /// per account signature.
  int _guideBadge = 0;
  String? _guideCheckedFor;

  PushService? _push;

  ShellCubit get _cubit => context.read<ShellCubit>();

  @override
  void initState() {
    super.initState();
    // A tapped outside-app notification lands here: the document it
    // names, or the notifications list.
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
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    WidgetsBinding.instance.addPostFrameCallback((_) => _checkGuideBadge());
    return Scaffold(
      key: _scaffold,
      drawer: ShellDrawer(
        strings: strings,
        guideBadge: _guideBadge,
        onOpenView: _open,
        onGuideReturned: () => _guideCheckedFor = null,
        onLogout: _logout,
      ),
      appBar: ShellTopBar(
        strings: strings,
        onMenu: () => _scaffold.currentState?.openDrawer(),
        onNewDocument: _newDocument,
        onNotifications: () => _open(ShellView.notifications),
      ),
      body: FlowContent(
        child: ShellBody(
          strings: strings,
          now: widget.now,
          searchController: _search,
          onOpenDoc: _openDoc,
          onOpenNote: _openNote,
          onOpenConversation: _openConversation,
          onOpenView: _open,
          onSiteChanged: () => setState(() {}),
        ),
      ),
    );
  }

  void _open(ShellView view) {
    if (view != _cubit.state.view) _search.clear();
    _cubit.open(view);
  }

  void _openDoc(String id) =>
      Navigator.of(context)
          .push(flowRoute<Object?>((_) => DocumentScreen(id: id)))
          .then((_) => _cubit.reload());

  void _openConversation(ShellConversationDto conversation) =>
      Navigator.of(context)
          .push(
            flowRoute<Object?>(
              (_) => ThreadScreen(
                id: conversation.id,
                peer: conversation.peerName,
              ),
            ),
          )
          .then((_) => _cubit.reload());

  Future<void> _openNote(ShellNotificationDto note) async {
    await _cubit.openNotification(note);
    if (!mounted) return;
    // A granted role/capability notification opens the Guide, where the
    // new grant is explained step by step.
    if (note.opensGuide) {
      await context.pushNamed(FlowRoute.guide.name);
      _guideCheckedFor = null;
      _cubit.reload();
      return;
    }
    final documentId = note.documentId;
    if (documentId != null) {
      _openDoc(documentId);
    } else {
      _cubit.reload();
    }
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

  Future<void> _newDocument() async {
    final state = _cubit.state;
    final id = await context.pushNamed<String>(
      FlowRoute.newDocument.name,
      extra: NewDocumentArgs(
        types: [for (final type in state.types) type.toPayload()],
        sites: [for (final site in state.sites) SiteDto.fromJson(site)],
        canOnBehalf: state.account.capabilities.createOnBehalf,
        ownerId: state.account.id,
      ),
    );
    if (id == null || !mounted) return;
    _cubit.reload();
    _openDoc(id);
  }

  Future<void> _logout() async {
    final auth = context.read<AuthCubit>();
    final push = context.read<PushService>();
    await push.unregisterForLogout();
    await _cubit.logout();
    auth.signedOutExternally();
  }

  void _checkGuideBadge() {
    final account = _cubit.state.account;
    if (_cubit.state.me == null) return;
    final signature = account.guideSignature;
    if (_guideCheckedFor == signature) return;
    _guideCheckedFor = signature;
    context
        .read<ProfileRepository>()
        .guideState()
        .then((guides) {
          if (!mounted) return;
          final pending = guides.rawList('pendingGuideRoles').length;
          if (pending != _guideBadge) {
            setState(() => _guideBadge = pending);
          }
        })
        .catchError((Object _) {
          // No guide state on this server: no badge, the Guide still
          // works.
        });
  }
}
