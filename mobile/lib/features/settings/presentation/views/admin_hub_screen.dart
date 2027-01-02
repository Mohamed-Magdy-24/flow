import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/features/pending_changes/domain/repositories/pending_change_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/admin_hub_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/admin_hub_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/admin_hub_screen_widgets/admin_hub_body.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';

/// One door to administration (#34), as on the web: the daily work
/// lives in the drawer; everything that sets the installation up
/// lives here, each row saying what the screen is for. Every screen
/// keeps its route; the hub only gathers them, capability-gated.
class AdminHubScreen extends StatelessWidget {
  const AdminHubScreen({super.key});

  Future<void> _open(
    BuildContext context,
    AdminHubDestination destination,
    ShellAccountDto account,
  ) async {
    final can = account.capabilities;
    switch (destination) {
      case AdminHubDestination.guide:
        await context.pushNamed(FlowRoute.guide.name);
      case AdminHubDestination.users:
        await context.pushNamed(
          FlowRoute.users.name,
          extra: UsersArgs(
            myId: account.id,
            eff: account.effective,
            roleCatalog: account.usersRoleCatalog,
            roleDetails: account.usersRoleDetails,
          ),
        );
      case AdminHubDestination.roles:
        await context.pushNamed(FlowRoute.rolesAdmin.name);
      case AdminHubDestination.locations:
        await context.pushNamed(FlowRoute.locations.name);
      case AdminHubDestination.docTypes:
        await context.pushNamed(FlowRoute.documentTypes.name);
      case AdminHubDestination.cycles:
        await context.pushNamed(FlowRoute.cycles.name);
      case AdminHubDestination.automation:
        await context.pushNamed(FlowRoute.automationWorkflows.name);
      case AdminHubDestination.access:
        await context.pushNamed(
          FlowRoute.access.name,
          extra: AccessArgs(
            canAccess: can.manageAccess,
            canRules: can.canOpenRules,
            canWriteRules: can.rulesManage,
          ),
        );
      case AdminHubDestination.paperPermissions:
        await context.pushNamed(FlowRoute.paperPermissions.name);
      case AdminHubDestination.accessRequests:
        await context.pushNamed(FlowRoute.accessRequests.name);
      case AdminHubDestination.pendingChanges:
        await context.pushNamed(FlowRoute.pendingChanges.name);
      case AdminHubDestination.eInvoicing:
        await context.pushNamed(FlowRoute.etaSettings.name);
      case AdminHubDestination.integrations:
        await context.pushNamed(FlowRoute.integrations.name);
      case AdminHubDestination.configTransfer:
        await context.pushNamed(FlowRoute.configTransfer.name);
      case AdminHubDestination.csvImport:
        await context.pushNamed(
          FlowRoute.csvImport.name,
          extra: CsvImportArgs(
            canUsers: can.manageUserRoles,
            canPapers: can.documentsCreateVisible,
          ),
        );
      case AdminHubDestination.delegations:
        await context.pushNamed(
          FlowRoute.delegations.name,
          extra: DelegationsArgs(
            myId: account.id,
            myName: account.fullName,
            canManage: can.manageDelegations,
          ),
        );
      case AdminHubDestination.audit:
        await context.pushNamed(FlowRoute.audit.name);
      case AdminHubDestination.myActivity:
        await context.pushNamed(FlowRoute.myActivity.name);
    }
    // The pending-changes badge and the gates read fresh on return,
    // as the web hub refetches them.
    if (context.mounted) await context.read<AdminHubCubit>().reload();
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => AdminHubCubit(
        context.read<ProfileRepository>(),
        context.read<PendingChangeRepository>(),
      ),
      child: Builder(
        builder: (context) => Scaffold(
          appBar: adminBar(strings, context),
          body: AdminHubBody(
            strings: strings,
            onOpen: (destination, account) =>
                _open(context, destination, account),
          ),
        ),
      ),
    );
  }
}
