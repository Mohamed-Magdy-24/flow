import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/account_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_page.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// The account page: profile, signatures, what you can do, asking for
/// more, and security — each card rebuilding on its own slice of state.
class AccountView extends StatefulWidget {
  const AccountView({super.key});

  @override
  State<AccountView> createState() => _AccountViewState();
}

class _AccountViewState extends State<AccountView> {
  final _name = TextEditingController();
  final _job = TextEditingController();
  final _phone = TextEditingController();
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _confirm = TextEditingController();

  Strings get _strings => context.read<LocaleCubit>().state;

  ProfileDraftDto get _profileDraft =>
      ProfileDraftDto(name: _name.text, job: _job.text, phone: _phone.text);

  PasswordDraftDto get _passwordDraft => PasswordDraftDto(
    current: _current.text,
    next: _next.text,
    confirm: _confirm.text,
  );

  Future<void> _uploadPhoto() async {
    final cubit = context.read<AccountCubit>();
    fp.PlatformFile? file;
    try {
      file = await fp.FilePicker.pickFile(type: fp.FileType.image);
    } catch (_) {
      return; // No picker on this platform.
    }
    if (file == null) return;
    await cubit.uploadPhoto(file.name, await file.readAsBytes());
  }

  Future<void> _changePassword() async {
    final ok = await context.read<AccountCubit>().changePassword(
      _current.text,
      _next.text,
    );
    if (ok) {
      _current.clear();
      _next.clear();
      _confirm.clear();
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = _strings;
    return BlocListener<AccountCubit, AccountState>(
      listenWhen: (a, b) => !identical(a.me, b.me) && b.me != null,
      listener: (context, state) {
        final profile = AccountProfileDto.fromPayload(state.me!);
        _name.text = profile.fullName;
        _job.text = profile.jobTitle;
        _phone.text = profile.phone;
      },
      child: Scaffold(
        appBar: adminBar(strings, context),
        body: BlocSelector<AccountCubit, AccountState, (PayloadDto?, Failure?)>(
          selector: (state) => (state.me, state.failure),
          builder: (context, gate) {
            final (me, failure) = gate;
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
              name: _name,
              job: _job,
              phone: _phone,
              current: _current,
              next: _next,
              confirm: _confirm,
              profileDraft: _profileDraft,
              passwordDraft: _passwordDraft,
              onChanged: () => setState(() {}),
              onUploadPhoto: _uploadPhoto,
              onChangePassword: _changePassword,
            );
          },
        ),
      ),
    );
  }
}
