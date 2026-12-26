part of '../settings_screens.dart';

extension _AccountViewStateParts2Section1 on _AccountViewState {
  Widget _accountViewStatePagePartSection1(
    dynamic avatar,
    dynamic cubit,
    dynamic me,
    dynamic photoBusy,
    String Function(String) t,
  ) {
    return Row(
      children: [
        CircleAvatar(
          radius: 28,
          backgroundColor: Palette.surfaceHover,
          backgroundImage: avatar == null
              ? null
              : MemoryImage(Uint8List.fromList(avatar)),
          child: avatar == null
              ? Text(
                  '${me['fullName'] ?? ''}'.trim().isEmpty
                      ? '?'
                      : '${me['fullName']}'.trim()[0].toUpperCase(),
                )
              : null,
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
                    onPressed: photoBusy ? null : _uploadPhoto,
                    child: Text(t('account.upload')),
                  ),
                  if (me['hasAvatar'] == true)
                    TextButton(
                      onPressed: photoBusy ? null : cubit.removePhoto,
                      child: Text(t('account.removePhoto')),
                    ),
                ],
              ),
              Text(
                t('account.photoHint'),
                style: flowText(Tk.tXs, color: Palette.muted),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
