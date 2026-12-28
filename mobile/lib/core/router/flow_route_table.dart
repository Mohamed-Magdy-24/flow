import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/admin_hub_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycles_list_screen.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen.dart';
import 'package:flow_mobile/features/messages/presentation/views/messages_screens.dart';
import 'package:flow_mobile/features/tracking/presentation/views/tracking_screen.dart';
import 'package:flow_mobile/core/widgets/my_activity_screen.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_archive_screen.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_modules_screen.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/onboarding_tour_screen.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen.dart';
import 'package:flow_mobile/features/productivity/demo_data_screen.dart';
import 'package:flow_mobile/features/productivity/email_paper_screen.dart';
import 'package:flow_mobile/features/productivity/reports_screen.dart';
import 'package:flow_mobile/features/productivity/whatsapp_screen.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen.dart';
import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';

import 'flow_admin_routes.dart';
import 'flow_routes.dart';

List<GoRoute> flowRouteTable({
  required Widget Function(BuildContext, ShellView) home,
}) {
  GoRoute route(FlowRoute r, Widget Function(BuildContext, GoRouterState) b) =>
      GoRoute(path: r.path, name: r.name, builder: b);
  return [
    route(FlowRoute.home, (c, s) => home(c, ShellView.home)),
    route(
      FlowRoute.desk,
      (c, s) => home(
        c,
        ShellView.values.firstWhere(
          (view) =>
              view.name ==
              DeskRouteDto.fromPathParameters(s.pathParameters).viewName,
          orElse: () => ShellView.home,
        ),
      ),
    ),
    route(FlowRoute.newDocument, (c, s) {
      final a = s.extra as NewDocumentArgs?;
      return NewDocumentScreen(
        types: a?.types ?? const [],
        sites: a?.sites ?? const [],
        canOnBehalf: a?.canOnBehalf ?? false,
        ownerId: a?.ownerId,
      );
    }),
    route(FlowRoute.document, (c, s) {
      return DocumentScreen(
        id: RouteIdDto.fromPathParameters(s.pathParameters).id,
      );
    }),
    route(
      FlowRoute.tracking,
      (c, s) => TrackingScreen(
        sites: (s.extra as TrackingArgs?)?.sites ?? const [],
        onOpenDoc: (id) => c.pushNamed(
          FlowRoute.document.name,
          pathParameters: {FlowRoute.idParameter: id},
        ),
      ),
    ),
    route(FlowRoute.archive, (c, s) {
      final a = s.extra as ArchiveArgs?;
      return ArchiveScreen(
        crossSearch: a?.crossSearch ?? false,
        onOpenDoc: (id) => c.pushNamed(
          FlowRoute.document.name,
          pathParameters: {FlowRoute.idParameter: id},
        ),
        sites: ArchiveSiteDto.listFrom(a?.sites ?? const []),
        canUpload: a?.canUpload ?? false,
        canManage: a?.canManage ?? false,
        canDelete: a?.canDelete ?? false,
      );
    }),
    route(
      FlowRoute.archiveItem,
      (c, s) => ArchiveItemScreen(
        id: RouteIdDto.fromPathParameters(s.pathParameters).id,
        onOpenDoc: (id) => c.pushNamed(
          FlowRoute.document.name,
          pathParameters: {FlowRoute.idParameter: id},
        ),
        canUpload: (s.extra as ArchiveItemArgs?)?.canUpload ?? false,
        canDelete: (s.extra as ArchiveItemArgs?)?.canDelete ?? false,
      ),
    ),
    route(FlowRoute.audit, (c, s) => const AuditScreen()),
    route(FlowRoute.automation, (c, s) => const AutomationRunsScreen()),
    route(FlowRoute.automationRun, (c, s) {
      return AutomationRunScreen(
        runId: RouteIdDto.fromPathParameters(s.pathParameters).id,
      );
    }),
    route(
      FlowRoute.budgets,
      (c, s) =>
          BudgetsScreen(canEdit: (s.extra as BudgetsArgs?)?.canEdit ?? false),
    ),
    route(FlowRoute.cycleBoard, (c, s) {
      final a = s.extra as CycleBoardArgs?;
      return CycleBoardScreen(
        typeCode: a?.typeCode ?? '',
        title: a?.title ?? '',
      );
    }),
    route(FlowRoute.delegations, (c, s) {
      final a = s.extra as DelegationsArgs?;
      return DelegationsScreen(
        myId: a?.myId,
        myName: a?.myName ?? '',
        canManage: a?.canManage ?? true,
      );
    }),
    route(FlowRoute.guide, (c, s) => const GuideScreen()),
    route(FlowRoute.account, (c, s) => const AccountScreen()),
    route(
      FlowRoute.guideTarget,
      (c, s) => s.extra as Widget? ?? const GuideScreen(),
    ),
    route(
      FlowRoute.automationWorkflows,
      (c, s) => const AutomationWorkflowsScreen(),
    ),
    route(
      FlowRoute.automationCanvas,
      (c, s) => AutomationCanvasScreen(
        workflowId: RouteIdDto.fromPathParameters(s.pathParameters).id,
      ),
    ),
    route(FlowRoute.myActivity, (c, s) => const MyActivityScreen()),
    ...flowAdminRoutes(),
    route(FlowRoute.adminHub, (c, s) => const AdminHubScreen()),
    route(FlowRoute.cycles, (c, s) => const CyclesListScreen()),
    route(FlowRoute.navisionArchive, (c, s) => const NavisionArchiveScreen()),
    route(FlowRoute.navisionModules, (c, s) => const NavisionModulesScreen()),
    route(FlowRoute.portal, (c, s) => const PortalScreen()),
    route(FlowRoute.whatsapp, (c, s) => const WhatsAppScreen()),
    route(FlowRoute.reports, (c, s) => const ReportsScreen()),
    route(FlowRoute.emailPaper, (c, s) => const EmailPaperScreen()),
    route(FlowRoute.demoData, (c, s) => const DemoDataScreen()),
    route(
      FlowRoute.notificationPrefs,
      (c, s) => const NotificationPrefsScreen(),
    ),
    route(FlowRoute.locations, (c, s) => const LocationsScreen()),
    route(FlowRoute.integrations, (c, s) => const IntegrationsScreen()),
    route(FlowRoute.dashboards, (c, s) => const DepartmentsScreen()),
    route(FlowRoute.monitoring, (c, s) => const MonitoringScreen()),
    route(
      FlowRoute.docTypeEditor,
      (c, s) =>
          DocTypeEditorScreen(typeId: (s.extra as DocTypeEditorArgs?)?.typeId),
    ),
    route(FlowRoute.onboardingTour, (c, s) {
      final me = s.extra as MeAccount?;
      return me == null ? const GuideScreen() : OnboardingTourScreen(me: me);
    }),
    route(
      FlowRoute.thread,
      (c, s) => ThreadScreen(
        id:
            (s.extra as ThreadArgs?)?.id ??
            RouteIdDto.fromPathParameters(s.pathParameters).id,
        peer: (s.extra as ThreadArgs?)?.peer ?? '',
      ),
    ),
  ];
}
