/// A capability the server can grant, named once here instead of as a raw
/// string at every gate. [wire] is the key the server sends in the
/// account's effective-capability map; unknown server capabilities simply
/// never match an enum value, so a new grant needs no app change to be
/// ignored safely and one enum entry to be gated on.
enum Capability {
  manageAccess('manageAccess'),
  manageUserRoles('manageUserRoles'),
  documentsApprove('documents.approve'),
  archive('archive'),
  viewAudit('viewAudit'),
  adminAutomations('admin.automations'),
  budgets('budgets'),
  dashboards('dashboards'),
  manageDocuments('manageDocuments'),
  manageDelegations('manageDelegations'),
  delegationsSelfRequest('delegations.selfRequest'),
  adminIntegrations('admin.integrations'),
  integrationsOwnAccount('integrations.ownAccount'),
  manageSites('manageSites'),
  communicationDm('communication.dm'),
  etaInvoice('etaInvoice'),
  etaSettings('etaSettings'),
  tracking('tracking'),
  usersSuspend('users.suspend'),
  usersResetPassword('users.resetPassword'),
  securitySessions('security.sessions'),
  securityResetTwoFactor('security.resetTwoFactor'),
  securityOwnAudit('security.ownAudit'),
  configTransfer('configTransfer'),
  documentsCreate('documents.create'),
  monitoring('monitoring'),
  rulesView('rulesView'),
  rulesManage('rulesManage');

  const Capability(this.wire);

  final String wire;
}
