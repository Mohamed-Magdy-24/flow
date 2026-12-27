import 'package:flow_mobile/core/domain/payload_dto.dart';

/// What the server says this account may do. Every flag is the server's
/// `effective` map read once, strictly: only a literal `true` grants, and
/// the two opt-out flags (`visibility.pipeline`, `communication.dm`,
/// `documents.create`) stay on unless the server sends a literal `false`.
class ShellCapabilitiesDto {
  const ShellCapabilitiesDto({
    required this.pipelineVisible,
    required this.tracking,
    required this.archive,
    required this.archiveCrossSearch,
    required this.archiveUpload,
    required this.archiveManage,
    required this.archiveDelete,
    required this.etaInvoice,
    required this.integrationsOwnAccount,
    required this.adminIntegrations,
    required this.viewAudit,
    required this.manageDelegations,
    required this.delegationsSelfRequest,
    required this.ownAudit,
    required this.manageAccess,
    required this.manageUserRoles,
    required this.rulesManage,
    required this.configTransfer,
    required this.usersSuspend,
    required this.usersResetPassword,
    required this.securitySessions,
    required this.manageSites,
    required this.manageDocuments,
    required this.dashboards,
    required this.budgets,
    required this.automations,
    required this.directMessagesVisible,
    required this.announce,
    required this.documentsCreateVisible,
    required this.createOnBehalf,
  });

  factory ShellCapabilitiesDto.fromPayload(PayloadDto effective) {
    bool grant(String key) => effective.value(key) == true;
    bool visible(String key) => effective.value(key) != false;
    return ShellCapabilitiesDto(
      pipelineVisible: visible('visibility.pipeline'),
      tracking: grant('tracking'),
      archive: grant('archive'),
      archiveCrossSearch: grant('archiveCrossSearch'),
      archiveUpload: grant('archiveUpload'),
      archiveManage: grant('archiveManage'),
      archiveDelete: grant('archiveDelete'),
      etaInvoice: grant('etaInvoice'),
      integrationsOwnAccount: grant('integrations.ownAccount'),
      adminIntegrations: grant('admin.integrations'),
      viewAudit: grant('viewAudit'),
      manageDelegations: grant('manageDelegations'),
      delegationsSelfRequest: grant('delegations.selfRequest'),
      ownAudit: grant('security.ownAudit'),
      manageAccess: grant('manageAccess'),
      manageUserRoles: grant('manageUserRoles'),
      rulesManage: grant('rulesManage'),
      configTransfer: grant('configTransfer'),
      usersSuspend: grant('users.suspend'),
      usersResetPassword: grant('users.resetPassword'),
      securitySessions: grant('security.sessions'),
      manageSites: grant('manageSites'),
      manageDocuments: grant('manageDocuments'),
      dashboards: grant('dashboards'),
      budgets: grant('budgets'),
      automations: grant('admin.automations'),
      directMessagesVisible: visible('communication.dm'),
      announce: grant('communication.announce'),
      documentsCreateVisible: visible('documents.create'),
      createOnBehalf: grant('documents.createOnBehalf'),
    );
  }

  final bool pipelineVisible;
  final bool tracking;
  final bool archive;
  final bool archiveCrossSearch;
  final bool archiveUpload;
  final bool archiveManage;
  final bool archiveDelete;
  final bool etaInvoice;
  final bool integrationsOwnAccount;
  final bool adminIntegrations;
  final bool viewAudit;
  final bool manageDelegations;
  final bool delegationsSelfRequest;
  final bool ownAudit;
  final bool manageAccess;
  final bool manageUserRoles;
  final bool rulesManage;
  final bool configTransfer;
  final bool usersSuspend;
  final bool usersResetPassword;
  final bool securitySessions;
  final bool manageSites;
  final bool manageDocuments;
  final bool dashboards;
  final bool budgets;
  final bool automations;
  final bool directMessagesVisible;
  final bool announce;
  final bool documentsCreateVisible;
  final bool createOnBehalf;

  bool get canManageRequests => manageAccess || manageUserRoles;
  bool get canCheckPendingChanges =>
      rulesManage || manageUserRoles || manageAccess || configTransfer;
  bool get canOpenUsers =>
      manageUserRoles || usersSuspend || usersResetPassword || securitySessions;
  bool get canOpenDelegations => manageDelegations || delegationsSelfRequest;
  bool get canOpenNavision =>
      integrationsOwnAccount || adminIntegrations || archive;
  bool get canOpenIntegrations => adminIntegrations || integrationsOwnAccount;
  bool get canOpenBudgets => budgets || dashboards;
}
