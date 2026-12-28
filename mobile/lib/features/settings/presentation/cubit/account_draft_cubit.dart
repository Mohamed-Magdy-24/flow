import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';

/// The account page's editable drafts: profile fields seeded from the
/// loaded profile, and the password fields, cleared once changed.
class AccountDraftState {
  const AccountDraftState({
    this.profile = const ProfileDraftDto(name: '', job: '', phone: ''),
    this.password = const PasswordDraftDto(current: '', next: '', confirm: ''),
  });

  final ProfileDraftDto profile;
  final PasswordDraftDto password;
}

/// Holds the drafts so the account page itself stays stateless; every
/// keystroke lands here and the save/change gates read from it.
class AccountDraftCubit extends Cubit<AccountDraftState> {
  AccountDraftCubit() : super(const AccountDraftState());

  void seedProfile(AccountProfileDto profile) {
    if (isClosed) return;
    emit(
      AccountDraftState(
        profile: ProfileDraftDto(
          name: profile.fullName,
          job: profile.jobTitle,
          phone: profile.phone,
        ),
        password: state.password,
      ),
    );
  }

  void nameChanged(String value) => _profile(name: value);
  void jobChanged(String value) => _profile(job: value);
  void phoneChanged(String value) => _profile(phone: value);

  void _profile({String? name, String? job, String? phone}) {
    if (isClosed) return;
    final draft = state.profile;
    emit(
      AccountDraftState(
        profile: ProfileDraftDto(
          name: name ?? draft.name,
          job: job ?? draft.job,
          phone: phone ?? draft.phone,
        ),
        password: state.password,
      ),
    );
  }

  void currentChanged(String value) => _password(current: value);
  void nextChanged(String value) => _password(next: value);
  void confirmChanged(String value) => _password(confirm: value);

  void _password({String? current, String? next, String? confirm}) {
    if (isClosed) return;
    final draft = state.password;
    emit(
      AccountDraftState(
        profile: state.profile,
        password: PasswordDraftDto(
          current: current ?? draft.current,
          next: next ?? draft.next,
          confirm: confirm ?? draft.confirm,
        ),
      ),
    );
  }

  void clearPassword() {
    if (isClosed) return;
    emit(
      AccountDraftState(
        profile: state.profile,
        password: const PasswordDraftDto(current: '', next: '', confirm: ''),
      ),
    );
  }
}
