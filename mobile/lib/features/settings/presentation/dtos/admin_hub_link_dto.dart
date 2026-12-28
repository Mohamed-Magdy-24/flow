import 'package:material_ui/material_ui.dart';

/// Where one admin-hub row leads: the web hub's rows in the web's
/// order, each landing on the mobile screen that already exists.
enum AdminHubDestination {
  guide,
  users,
  roles,
  locations,
  docTypes,
  cycles,
  automation,
  access,
  rules,
  paperPermissions,
  accessRequests,
  pendingChanges,
  eInvoicing,
  integrations,
  configTransfer,
  csvImport,
  delegations,
  audit,
  myActivity,
}

/// One admin-hub row: what the screen is called, what it is for, and
/// the count it carries (pending changes only, as on the web).
class AdminHubLinkDto {
  const AdminHubLinkDto({
    required this.destination,
    required this.titleKey,
    required this.descriptionKey,
    required this.icon,
    this.badge = 0,
  });

  final AdminHubDestination destination;
  final String titleKey;
  final String descriptionKey;
  final IconData icon;
  final int badge;

  bool get hasBadge => badge > 0;
}
