import 'package:flow_mobile/core/domain/payload_dto.dart';

import '../domain/site_dto.dart';

import 'package:flow_mobile/features/settings/presentation/views/access_screen.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_types_screen.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen.dart';
import 'package:flow_mobile/features/messages/presentation/views/messages_screens.dart';
import 'package:flow_mobile/features/tracking/presentation/views/tracking_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import 'flow_routes.dart';

GoRoute _route(FlowRoute r, Widget Function(BuildContext, GoRouterState) b) =>
    GoRoute(path: r.path, name: r.name, builder: b);

GoRouter buildFlowRouter({
  required Widget Function(BuildContext) home,
  bool guardAuth = true,
}) {
  return GoRouter(
    initialLocation: FlowRoute.home.path,
    redirect: (context, state) {
      final signedOut = context.read<AuthCubit>().state == AuthStatus.signedOut;
      if (guardAuth &&
          signedOut &&
          state.matchedLocation != FlowRoute.home.path) {
        return FlowRoute.home.path;
      }
      return null;
    },
    routes: [
      _route(FlowRoute.home, (c, s) => home(c)),
      _route(FlowRoute.newDocument, (c, s) {
        final a = s.extra as NewDocumentArgs?;
        return NewDocumentScreen(
          types: a?.types ?? const [],
          sites: [for (final s in (a?.sites ?? const <SiteDto>[])) s.toJson()],
          canOnBehalf: a?.canOnBehalf ?? false,
          ownerId: a?.ownerId,
        );
      }),
      _route(
        FlowRoute.document,
        (c, s) => DocumentScreen(id: s.pathParameters['id']!),
      ),
      _route(
        FlowRoute.tracking,
        (c, s) => TrackingScreen(
          sites: (s.extra as TrackingArgs?)?.sites ?? const [],

          onOpenDoc: (id) =>
              c.pushNamed(FlowRoute.document.name, pathParameters: {'id': id}),
        ),
      ),
      _route(FlowRoute.archive, (c, s) {
        final a = s.extra as ArchiveArgs?;
        return ArchiveScreen(
          crossSearch: a?.crossSearch ?? false,
          onOpenDoc: (id) =>
              c.pushNamed(FlowRoute.document.name, pathParameters: {'id': id}),
          sites: ArchiveSiteDto.listFrom(a?.sites ?? const []),
          canUpload: a?.canUpload ?? false,
          canManage: a?.canManage ?? false,
          canDelete: a?.canDelete ?? false,
        );
      }),
      _route(
        FlowRoute.archiveItem,
        (c, s) => ArchiveItemScreen(
          id: s.pathParameters['id']!,
          onOpenDoc: (id) =>
              c.pushNamed(FlowRoute.document.name, pathParameters: {'id': id}),
          canUpload: (s.extra as ArchiveItemArgs?)?.canUpload ?? false,
          canDelete: (s.extra as ArchiveItemArgs?)?.canDelete ?? false,
        ),
      ),
      _route(FlowRoute.audit, (c, s) => const AuditScreen()),
      _route(FlowRoute.automation, (c, s) => const AutomationRunsScreen()),
      _route(
        FlowRoute.automationRun,
        (c, s) => AutomationRunScreen(runId: s.pathParameters['id']!),
      ),
      _route(FlowRoute.budgets, (c, s) => const BudgetsScreen()),
      _route(FlowRoute.cycleBoard, (c, s) {
        final a = s.extra as CycleBoardArgs?;
        return CycleBoardScreen(
          typeCode: a?.typeCode ?? '',
          title: a?.title ?? '',
        );
      }),
      _route(FlowRoute.delegations, (c, s) {
        final a = s.extra as DelegationsArgs?;
        return DelegationsScreen(
          myId: a?.myId,
          myName: a?.myName ?? '',
          canManage: a?.canManage ?? true,
        );
      }),
      _route(FlowRoute.access, (c, s) => const AccessScreen()),
      _route(FlowRoute.users, (c, s) {
        final a = s.extra as UsersArgs?;
        return UsersScreen(
          roleCatalog: a?.roleCatalog ?? const [],
          roleDetails: a?.roleDetails ?? const [],
          eff: PayloadDto.fromDynamic(a?.eff),
          myId: a?.myId,
        );
      }),
      _route(FlowRoute.documentTypes, (c, s) => const DocTypesScreen()),
      _route(FlowRoute.guide, (c, s) => const GuideScreen()),
      _route(FlowRoute.account, (c, s) => const AccountScreen()),
      _route(
        FlowRoute.guideTarget,
        (c, s) => s.extra as Widget? ?? const GuideScreen(),
      ),
      _route(
        FlowRoute.capabilities,
        (c, s) => CapabilitiesScreen(user: PayloadDto.fromDynamic(s.extra)),
      ),
      _route(
        FlowRoute.automationWorkflows,
        (c, s) => const AutomationWorkflowsScreen(),
      ),
      _route(
        FlowRoute.thread,
        (c, s) => ThreadScreen(
          id: (s.extra as ThreadArgs?)?.id ?? s.pathParameters['id']!,
          peer: (s.extra as ThreadArgs?)?.peer ?? '',
        ),
      ),
    ],
  );
}
