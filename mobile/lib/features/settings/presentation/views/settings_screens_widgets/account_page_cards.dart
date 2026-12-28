import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/account_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/account_draft_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_profile_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_security_card.dart';

/// The profile card on its own slices: avatar/photo/save state from
/// the account cubit, the editable draft from the draft cubit.
class AccountProfileCardHost extends StatelessWidget {
  const AccountProfileCardHost({
    super.key,
    required this.strings,
    required this.profile,
    required this.onUploadPhoto,
  });

  final Strings strings;
  final AccountProfileDto profile;
  final VoidCallback onUploadPhoto;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<AccountCubit>();
    final drafts = context.read<AccountDraftCubit>();
    return BlocSelector<AccountCubit, AccountState, (List<int>?, bool, bool)>(
      selector: (state) => (state.avatar, state.photoBusy, state.saving),
      builder: (context, slice) {
        final (avatar, photoBusy, saving) = slice;
        return BlocSelector<
          AccountDraftCubit,
          AccountDraftState,
          ProfileDraftDto
        >(
          selector: (state) => state.profile,
          builder: (context, draft) => AccountProfileCard(
            strings: strings,
            profile: profile,
            avatar: avatar,
            photoBusy: photoBusy,
            draft: draft,
            canSave: draft.validName && draft.isDirtyVs(profile) && !saving,
            onNameChanged: drafts.nameChanged,
            onJobChanged: drafts.jobChanged,
            onPhoneChanged: drafts.phoneChanged,
            onUploadPhoto: onUploadPhoto,
            onRemovePhoto: cubit.removePhoto,
            onSave: () => cubit.saveProfile(
              name: draft.name,
              job: draft.job,
              phone: draft.phone,
            ),
          ),
        );
      },
    );
  }
}

/// The security card on its own slices: sessions/changing state from
/// the account cubit, the password draft from the draft cubit.
class AccountSecurityCardHost extends StatelessWidget {
  const AccountSecurityCardHost({
    super.key,
    required this.strings,
    required this.onChangePassword,
  });

  final Strings strings;
  final VoidCallback onChangePassword;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<AccountCubit>();
    final drafts = context.read<AccountDraftCubit>();
    return BlocSelector<
      AccountCubit,
      AccountState,
      (List<AccountSessionDto>, bool, bool)
    >(
      selector: (state) =>
          (state.sessions, state.changing, state.singleSession),
      builder: (context, slice) {
        final (sessions, changing, singleSession) = slice;
        return BlocSelector<
          AccountDraftCubit,
          AccountDraftState,
          PasswordDraftDto
        >(
          selector: (state) => state.password,
          builder: (context, draft) => AccountSecurityCard(
            strings: strings,
            draft: draft,
            changing: changing,
            sessions: sessions,
            onCurrentChanged: drafts.currentChanged,
            onNextChanged: drafts.nextChanged,
            onConfirmChanged: drafts.confirmChanged,
            onChangePassword: onChangePassword,
            onEndSession: cubit.endSession,
            singleSession: singleSession,
            onSingleSession: cubit.setSingleSession,
          ),
        );
      },
    );
  }
}
