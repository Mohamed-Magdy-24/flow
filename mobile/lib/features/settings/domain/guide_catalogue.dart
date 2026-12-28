import 'package:flow_mobile/core/domain/capability.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/guide_catalogue_a.dart';
import 'package:flow_mobile/features/settings/domain/guide_catalogue_b.dart';
import 'package:flow_mobile/features/settings/domain/guide_entry.dart';

/// Every Guide topic the catalogue knows, before the account's roles and
/// capabilities filter it down (see [guideEntriesFor]).
const guideCatalogue = <GuideEntry>[...guideCatalogueA, ...guideCatalogueB];

GuideEntry? guideEntryById(String id) {
  for (final entry in guideCatalogue) {
    if (entry.id == id) return entry;
  }
  return null;
}

/// Whether [entry] is one this account reaches. Messages is the one
/// default-on capability: the shell shows it unless the server explicitly
/// turned it off, and the Guide matches the shell.
bool guideEntryVisible(MeAccount me, GuideEntry entry) {
  if (entry.id == 'messages') {
    return me.notDenied(Capability.communicationDm.wire);
  }
  if (entry.capabilities.isEmpty || me.grantedAny(entry.capabilities)) {
    return true;
  }
  return entry.orUsableIntegration && me.integrationsUsable > 0;
}

/// The Guide for the logged-in account: only the topics its roles and
/// capabilities reach, sorted A–Z by the title in the person's language —
/// so Arabic sorts by Arabic, not by the English the ids happen to carry.
List<GuideEntry> guideEntriesFor(MeAccount me, Strings t) {
  final entries = guideCatalogue.where((e) => guideEntryVisible(me, e)).toList()
    ..sort((a, b) => t(a.titleKey).compareTo(t(b.titleKey)));
  return entries;
}
