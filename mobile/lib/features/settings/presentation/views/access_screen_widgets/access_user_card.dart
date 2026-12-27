import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';

/// One person on the access list: who they are, what they can create, and
/// whether their access is still pending. Tapping opens their grant sheet.
class AccessUserCard extends StatelessWidget {
  const AccessUserCard({
    super.key,
    required this.strings,
    required this.user,
    required this.onTap,
  });

  final Strings strings;
  final SettingsUserDto user;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s3),
    child: FlowCard(
      onTap: onTap,
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  user.fullName,
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
                Text(
                  user.email,
                  textDirection: TextDirection.ltr,
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
                Text(
                  '${strings('access.canCreate')}: '
                  '${user.hasTypes ? user.typeCodesLabel : strings('access.none')}',
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
              ],
            ),
          ),
          FlowBadge(
            user.hasTypes
                ? strings('access.active')
                : strings('access.pending'),
            tone: user.hasTypes ? Tone.success : Tone.warning,
          ),
        ],
      ),
    ),
  );
}
