import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/account_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_access_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_profile_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_security_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_section.dart';

/// The loaded account page: title, then each card on its own slice of
/// the account state.
class AccountPage extends StatelessWidget {
  const AccountPage({
    super.key,
    required this.strings,
    required this.me,
    required this.name,
    required this.job,
    required this.phone,
    required this.current,
    required this.next,
    required this.confirm,
    required this.profileDraft,
    required this.passwordDraft,
    required this.onChanged,
    required this.onUploadPhoto,
    required this.onChangePassword,
  });

  final Strings strings;
  final PayloadDto me;
  final TextEditingController name;
  final TextEditingController job;
  final TextEditingController phone;
  final TextEditingController current;
  final TextEditingController next;
  final TextEditingController confirm;
  final ProfileDraftDto profileDraft;
  final PasswordDraftDto passwordDraft;
  final VoidCallback onChanged;
  final VoidCallback onUploadPhoto;
  final VoidCallback onChangePassword;

  @override
  Widget build(BuildContext context) {
    final profile = AccountProfileDto.fromPayload(me);
    final cubit = context.read<AccountCubit>();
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
        BlocSelector<AccountCubit, AccountState, (List<int>?, bool, bool)>(
          selector: (state) => (state.avatar, state.photoBusy, state.saving),
          builder: (context, slice) {
            final (avatar, photoBusy, saving) = slice;
            return AccountProfileCard(
              strings: strings,
              profile: profile,
              avatar: avatar,
              photoBusy: photoBusy,
              name: name,
              job: job,
              phone: phone,
              canSave:
                  profileDraft.validName &&
                  profileDraft.isDirtyVs(profile) &&
                  !saving,
              onChanged: onChanged,
              onUploadPhoto: onUploadPhoto,
              onRemovePhoto: cubit.removePhoto,
              onSave: () => cubit.saveProfile(
                name: name.text,
                job: job.text,
                phone: phone.text,
              ),
            );
          },
        ),
        const SizedBox(height: Tk.s3),
        const SignatureSection(),
        const SizedBox(height: Tk.s3),
        AccountAccessCard(strings: strings, profile: profile),
        const SizedBox(height: Tk.s3),
        RequestAccessCard(me: me),
        const SizedBox(height: Tk.s3),
        BlocSelector<AccountCubit, AccountState, (List<PayloadDto>, bool)>(
          selector: (state) => (state.sessions, state.changing),
          builder: (context, slice) {
            final (sessions, changing) = slice;
            return AccountSecurityCard(
              strings: strings,
              current: current,
              next: next,
              confirm: confirm,
              draft: passwordDraft,
              changing: changing,
              sessions: AccountSessionDto.listFromPayloads(
                sessions,
                strings: strings,
              ),
              onChanged: onChanged,
              onChangePassword: onChangePassword,
              onEndSession: cubit.endSession,
            );
          },
        ),
      ],
    );
  }
}
