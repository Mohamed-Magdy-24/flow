import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/account_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/account_draft_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_page.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// The account page: profile, signatures, what you can do, asking for
/// more, and security — each card rebuilding on its own slice of state.
/// The editable drafts live in [AccountDraftCubit].
class AccountView extends StatelessWidget {
  const AccountView({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => AccountDraftCubit(),
    child: const AccountViewBody(),
  );
}

/// The page body; seeds the profile draft whenever a fresh profile
/// loads, so the fields show what the server kept.
class AccountViewBody extends StatelessWidget {
  const AccountViewBody({super.key});

  Future<void> _uploadPhoto(BuildContext context) async {
    final cubit = context.read<AccountCubit>();
    final notice = context.read<NoticeCubit>();
    fp.PlatformFile? file;
    try {
      file = await fp.FilePicker.pickFile(type: fp.FileType.image);
    } catch (_) {
      notice.show('attachments.pickerUnavailable');
      return;
    }
    if (file == null) return;
    await cubit.uploadPhoto(file.name, await file.readAsBytes());
  }

  Future<void> _changePassword(BuildContext context) async {
    final drafts = context.read<AccountDraftCubit>();
    final draft = drafts.state.password;
    final ok = await context.read<AccountCubit>().changePassword(
      draft.current,
      draft.next,
    );
    if (ok) drafts.clearPassword();
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.read<LocaleCubit>().state;
    return BlocListener<AccountCubit, AccountState>(
      listenWhen: (a, b) =>
          !identical(a.profile, b.profile) && b.profile != null,
      listener: (context, state) =>
          context.read<AccountDraftCubit>().seedProfile(state.profile!),
      child: Scaffold(
        appBar: adminBar(strings, context),
        body:
            BlocSelector<
              AccountCubit,
              AccountState,
              (MeAccount?, AccountProfileDto?, Failure?)
            >(
              selector: (state) => (state.me, state.profile, state.failure),
              builder: (context, gate) {
                final (me, profile, failure) = gate;
                if (me == null) {
                  return Center(
                    child: failure == null
                        ? const FlowLoading(size: 64)
                        : Text(
                            strings(failure.messageKey),
                            style: flowText(Tk.tSm, color: Palette.muted),
                          ),
                  );
                }
                return AccountPage(
                  strings: strings,
                  me: me,
                  profile: profile!,
                  onUploadPhoto: () => _uploadPhoto(context),
                  onChangePassword: () => _changePassword(context),
                );
              },
            ),
      ),
    );
  }
}
