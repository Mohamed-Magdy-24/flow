import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/admin_hub_link_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';

export 'package:flow_mobile/features/settings/presentation/dtos/admin_hub_link_dto.dart';

/// The admin hub as the screen renders it (#34): the account the rows
/// were gated on — the users, delegations and import rows carry its
/// arguments onward — and the rows this account may open.
class AdminHubViewDto {
  const AdminHubViewDto({required this.account, required this.links});

  /// The web hub's catalogue, gated exactly as the web hub and the
  /// drawer gate each screen. The Guide leads and is open to all: it
  /// explains every row below, filtered by the reader's role.
  factory AdminHubViewDto.forAccount(
    ShellAccountDto account, {
    required int pendingChanges,
  }) {
    final can = account.capabilities;
    return AdminHubViewDto(
      account: account,
      links: [
        const AdminHubLinkDto(
          destination: AdminHubDestination.guide,
          titleKey: 'navGuide',
          descriptionKey: 'admin.desc.guide',
          icon: LucideIcons.bookOpen,
        ),
        if (can.canOpenUsers)
          const AdminHubLinkDto(
            destination: AdminHubDestination.users,
            titleKey: 'navUsers',
            descriptionKey: 'admin.desc.users',
            icon: LucideIcons.users,
          ),
        if (can.manageUserRoles)
          const AdminHubLinkDto(
            destination: AdminHubDestination.roles,
            titleKey: 'nav.roles',
            descriptionKey: 'admin.desc.roles',
            icon: LucideIcons.userCog,
          ),
        if (can.manageSites)
          const AdminHubLinkDto(
            destination: AdminHubDestination.locations,
            titleKey: 'navFactories',
            descriptionKey: 'admin.desc.factories',
            icon: LucideIcons.mapPin,
          ),
        if (can.manageDocuments)
          const AdminHubLinkDto(
            destination: AdminHubDestination.docTypes,
            titleKey: 'navDocTypes',
            descriptionKey: 'admin.desc.docTypes',
            icon: LucideIcons.fileCog,
          ),
        if (can.manageDocuments)
          const AdminHubLinkDto(
            destination: AdminHubDestination.cycles,
            titleKey: 'nav.cycles',
            descriptionKey: 'admin.desc.cycles',
            icon: LucideIcons.workflow,
          ),
        if (can.automations)
          const AdminHubLinkDto(
            destination: AdminHubDestination.automation,
            titleKey: 'nav.automation',
            descriptionKey: 'admin.desc.automation',
            icon: LucideIcons.network,
          ),
        if (can.manageAccess)
          const AdminHubLinkDto(
            destination: AdminHubDestination.access,
            titleKey: 'navAccess',
            descriptionKey: 'admin.desc.access',
            icon: LucideIcons.shieldCheck,
          ),
        if (can.canOpenRules)
          const AdminHubLinkDto(
            destination: AdminHubDestination.rules,
            titleKey: 'nav.rules',
            descriptionKey: 'admin.desc.rules',
            icon: LucideIcons.shieldCheck,
          ),
        if (can.manageAccess)
          const AdminHubLinkDto(
            destination: AdminHubDestination.paperPermissions,
            titleKey: 'navPaperPermissions',
            descriptionKey: 'admin.desc.paperPermissions',
            icon: LucideIcons.scrollText,
          ),
        if (can.canManageRequests)
          const AdminHubLinkDto(
            destination: AdminHubDestination.accessRequests,
            titleKey: 'navAccessRequests',
            descriptionKey: 'admin.desc.accessRequests',
            icon: LucideIcons.shieldCheck,
          ),
        if (can.canCheckPendingChanges)
          AdminHubLinkDto(
            destination: AdminHubDestination.pendingChanges,
            titleKey: 'nav.pendingChanges',
            descriptionKey: 'admin.desc.pendingChanges',
            icon: LucideIcons.shieldCheck,
            badge: pendingChanges,
          ),
        if (can.etaSettings)
          const AdminHubLinkDto(
            destination: AdminHubDestination.eInvoicing,
            titleKey: 'nav.eInvoicing',
            descriptionKey: 'admin.desc.eInvoicing',
            icon: LucideIcons.receipt,
          ),
        if (can.canOpenIntegrations)
          const AdminHubLinkDto(
            destination: AdminHubDestination.integrations,
            titleKey: 'navIntegrations',
            descriptionKey: 'admin.desc.integrations',
            icon: LucideIcons.plug,
          ),
        if (can.configTransfer)
          const AdminHubLinkDto(
            destination: AdminHubDestination.configTransfer,
            titleKey: 'navConfigTransfer',
            descriptionKey: 'admin.desc.configTransfer',
            icon: LucideIcons.arrowLeftRight,
          ),
        if (can.canCsvImport)
          const AdminHubLinkDto(
            destination: AdminHubDestination.csvImport,
            titleKey: 'csvImport.title',
            descriptionKey: 'admin.desc.csvImport',
            icon: LucideIcons.fileUp,
          ),
        if (can.canOpenDelegations)
          const AdminHubLinkDto(
            destination: AdminHubDestination.delegations,
            titleKey: 'navDelegations',
            descriptionKey: 'admin.desc.delegations',
            icon: LucideIcons.userCog,
          ),
        if (can.viewAudit)
          const AdminHubLinkDto(
            destination: AdminHubDestination.audit,
            titleKey: 'navAudit',
            descriptionKey: 'admin.desc.audit',
            icon: LucideIcons.scrollText,
          ),
        if (can.ownAudit)
          const AdminHubLinkDto(
            destination: AdminHubDestination.myActivity,
            titleKey: 'g.navActivity',
            descriptionKey: 'admin.desc.myActivity',
            icon: LucideIcons.shieldCheck,
          ),
      ],
    );
  }

  final ShellAccountDto account;
  final List<AdminHubLinkDto> links;
}
