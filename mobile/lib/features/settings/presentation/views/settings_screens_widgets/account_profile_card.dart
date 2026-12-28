import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_field_label.dart';

/// The profile card: photo, Flow ID, and the editable name, job and
/// phone, with the save the unsaved-changes check enables.
class AccountProfileCard extends StatelessWidget {
  const AccountProfileCard({
    super.key,
    required this.strings,
    required this.profile,
    required this.avatar,
    required this.photoBusy,
    required this.draft,
    required this.canSave,
    required this.onNameChanged,
    required this.onJobChanged,
    required this.onPhoneChanged,
    required this.onUploadPhoto,
    required this.onRemovePhoto,
    required this.onSave,
  });

  final Strings strings;
  final AccountProfileDto profile;
  final List<int>? avatar;
  final bool photoBusy;
  final ProfileDraftDto draft;
  final bool canSave;
  final ValueChanged<String> onNameChanged;
  final ValueChanged<String> onJobChanged;
  final ValueChanged<String> onPhoneChanged;
  final VoidCallback onUploadPhoto;
  final VoidCallback onRemovePhoto;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            strings('account.profile'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s3),
          _AccountAvatarRow(
            strings: strings,
            profile: profile,
            avatar: avatar,
            photoBusy: photoBusy,
            onUploadPhoto: onUploadPhoto,
            onRemovePhoto: onRemovePhoto,
          ),
          AccountFieldLabel(strings('account.flowId')),
          Text(
            profile.publicId,
            textDirection: TextDirection.ltr,
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          Text(
            strings('account.flowIdHint'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: strings('account.fullName'),
            initialValue: draft.name,
            rtlAware: true,
            onChanged: onNameChanged,
          ),
          const SizedBox(height: Tk.s3),
          AccountFieldLabel(strings('account.email')),
          Text(
            profile.email,
            textDirection: TextDirection.ltr,
            style: flowText(Tk.tSm),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: strings('account.jobTitle'),
            initialValue: draft.job,
            rtlAware: true,
            onChanged: onJobChanged,
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: strings('account.phone'),
            initialValue: draft.phone,
            keyboard: TextInputType.phone,
            onChanged: onPhoneChanged,
          ),
          const SizedBox(height: Tk.s4),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: FilledButton(
              onPressed: canSave ? onSave : null,
              child: Text(strings('account.saveProfile')),
            ),
          ),
        ],
      ),
    );
  }
}

/// The photo, its upload/remove actions, and the hint under them.
class _AccountAvatarRow extends StatelessWidget {
  const _AccountAvatarRow({
    required this.strings,
    required this.profile,
    required this.avatar,
    required this.photoBusy,
    required this.onUploadPhoto,
    required this.onRemovePhoto,
  });

  final Strings strings;
  final AccountProfileDto profile;
  final List<int>? avatar;
  final bool photoBusy;
  final VoidCallback onUploadPhoto;
  final VoidCallback onRemovePhoto;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        CircleAvatar(
          radius: 28,
          backgroundColor: Palette.surfaceHover,
          backgroundImage: avatar == null
              ? null
              : MemoryImage(Uint8List.fromList(avatar!)),
          child: avatar == null ? Text(profile.initial) : null,
        ),
        const SizedBox(width: Tk.s3),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: Tk.s2,
                children: [
                  OutlinedButton(
                    onPressed: photoBusy ? null : onUploadPhoto,
                    child: Text(strings('account.upload')),
                  ),
                  if (profile.hasAvatar)
                    TextButton(
                      onPressed: photoBusy ? null : onRemovePhoto,
                      child: Text(strings('account.removePhoto')),
                    ),
                ],
              ),
              Text(
                strings('account.photoHint'),
                style: flowText(Tk.tXs, color: Palette.muted),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
