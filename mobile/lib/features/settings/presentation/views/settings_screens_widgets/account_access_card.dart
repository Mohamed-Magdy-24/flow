import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_field_label.dart';

/// What this account can do: its roles, paper types and locations.
class AccountAccessCard extends StatelessWidget {
  const AccountAccessCard({
    super.key,
    required this.strings,
    required this.profile,
  });

  final Strings strings;
  final AccountProfileDto profile;

  @override
  Widget build(BuildContext context) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            strings('account.myAccess'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          AccountFieldLabel(strings('account.roles')),
          AccountChips(
            items: profile.roleLabels(strings),
            empty: strings('account.noRoles'),
          ),
          AccountFieldLabel(strings('account.types')),
          AccountChips(
            items: profile.typeCodes,
            empty: strings('account.noTypes'),
          ),
          AccountFieldLabel(strings('account.sites')),
          AccountChips(
            items: profile.siteCodes,
            empty: strings('account.noSites'),
          ),
          const SizedBox(height: Tk.s3),
          Text(
            strings('account.accessNote'),
            style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
          ),
        ],
      ),
    );
  }
}
