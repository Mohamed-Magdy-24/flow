import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_access_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_page_cards.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/two_factor_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_panel.dart';

/// The loaded account page: title, then each card on its own slice of
/// the account state.
class AccountPage extends StatelessWidget {
  const AccountPage({
    super.key,
    required this.strings,
    required this.me,
    required this.profile,
    required this.onUploadPhoto,
    required this.onChangePassword,
  });

  final Strings strings;

  /// Only for the access-requests card; everything else reads [profile].
  final MeAccount me;
  final AccountProfileDto profile;
  final VoidCallback onUploadPhoto;
  final VoidCallback onChangePassword;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
      children: [
        Text(
          strings('account.title'),
          style: flowText(
            Tk.tDisplay,
            w: FontWeight.w600,
            height: 1.15,
            letter: -0.68,
          ),
        ),
        const SizedBox(height: Tk.s4),
        AccountProfileCardHost(
          strings: strings,
          profile: profile,
          onUploadPhoto: onUploadPhoto,
        ),
        const SizedBox(height: Tk.s3),
        const SignaturePanel(),
        const SizedBox(height: Tk.s3),
        AccountAccessCard(strings: strings, profile: profile),
        const SizedBox(height: Tk.s3),
        RequestAccessCard(me: me),
        const SizedBox(height: Tk.s3),
        AccountSecurityCardHost(
          strings: strings,
          onChangePassword: onChangePassword,
        ),
        const SizedBox(height: Tk.s3),
        TwoFactorCard(strings: strings),
      ],
    );
  }
}
