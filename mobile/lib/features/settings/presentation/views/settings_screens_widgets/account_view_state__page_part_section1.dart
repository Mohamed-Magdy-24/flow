part of '../settings_screens.dart';

extension _AccountViewStateParts2Section1 on _AccountViewState {
  Widget _accountViewStatePagePartSection1(
    dynamic avatar,
    AccountCubit cubit,
    PayloadDto me,
    dynamic photoBusy,
    Strings t,
  ) {
    return Row(
      children: [
        CircleAvatar(
          radius: 28,
          backgroundColor: Palette.surfaceHover,
          backgroundImage: avatar == null
              ? null
              : MemoryImage(Uint8List.fromList((avatar as List<int>))),
          child: avatar == null
              ? Text(
                  '${me.value('fullName') ?? ''}'.trim().isEmpty
                      ? '?'
                      : '${me.value('fullName')}'.trim()[0].toUpperCase(),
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
                    onPressed: (photoBusy as bool) ? null : _uploadPhoto,
                    child: Text(t('account.upload')),
                  ),
                  if (me.boolean('hasAvatar') == true)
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
