import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_notify_intent.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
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
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_guide_badge.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_top_bar.dart';
import 'package:flow_mobile/features/shell/presentation/views/global_search_screen.dart';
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

  final _guideBadge = ShellGuideBadge();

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
        guideBadge: _guideBadge.count,
        onOpenView: _open,
        onGuideReturned: _guideBadge.invalidate,
        onLogout: _logout,
      ),
      appBar: ShellTopBar(
        strings: strings,
        onMenu: () => _scaffold.currentState?.openDrawer(),
        onNewDocument: _newDocument,
        onNotifications: () => _open(ShellView.notifications),
        onSearch: _openSearch,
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

  void _pushReload(Widget screen) =>
      Navigator.of(context)
          .push(flowRoute<Object?>((_) => screen))
          .then((_) => _cubit.reload());
  void _openDoc(String id, {DocumentNotifyIntent? notifyIntent}) =>
      _pushReload(DocumentScreen(id: id, notifyIntent: notifyIntent));
  void _openSearch() => _pushReload(const GlobalSearchScreen());
  void _openConversation(ShellConversationDto conversation) => _pushReload(
    ThreadScreen(id: conversation.id, peer: conversation.peerName),
  );

  Future<void> _openNote(ShellNotificationDto note) async {
    await _cubit.openNotification(note);
    if (!mounted) return;
    // A granted role/capability notification opens the Guide, where the
    // new grant is explained step by step.
    if (note.opensGuide) {
      await context.pushNamed(FlowRoute.guide.name);
      _guideBadge.invalidate();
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
      // The Approve/Return button's intent rides into the paper and
      // is consumed there (#36); without a trusted paper it is spent
      // on the notifications list, whose rows decide in place.
      _openDoc(
        documentId,
        notifyIntent: DocumentNotifyIntent.parse(target.action),
      );
    } else {
      _open(ShellView.notifications);
    }
  }

  Future<void> _newDocument() async {
    final state = _cubit.state;
    final id = await context.pushNamed<String>(
      FlowRoute.newDocument.name,
      extra: NewDocumentArgs(
        types: [
          for (final type in state.types)
            DocumentTypeDto.fromCatalog(
              code: type.code,
              nameAr: type.nameAr,
              nameEn: type.nameEn,
              minAttachments: type.minAttachments,
              formSchema: type.formSchema,
            ),
        ],
        sites: [
          for (final site in state.sites) DocumentSiteDto.fromSite(site.site),
        ],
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

  void _checkGuideBadge() => _guideBadge.check(
    hasAccount: _cubit.state.hasAccount,
    signature: _cubit.state.account.guideSignature,
    profile: context.read<ProfileRepository>(),
    isMounted: () => mounted,
    onChanged: () => setState(() {}),
  );
}
