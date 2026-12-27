part of '../settings_screens.dart';

extension _AccountViewStateParts2Section2 on _AccountViewState {
  Widget _accountViewStatePagePartSection2(
    dynamic avatar,
    AccountCubit cubit,
    PayloadDto me,
    dynamic photoBusy,
    AccountState state,
    Strings t,
  ) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('account.profile'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s3),
          _accountViewStatePagePartSection1(avatar, cubit, me, photoBusy, t),
          _label(t('account.flowId')),
          Text(
            '${me.value('publicId') ?? ''}',
            textDirection: TextDirection.ltr,
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          Text(
            t('account.flowIdHint'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('account.fullName'),
            controller: _name,
            rtlAware: true,
            onChanged: (_) => _updateState(() {}),
          ),
          const SizedBox(height: Tk.s3),
          _label(t('account.email')),
          Text(
            '${me.value('email') ?? ''}',
            textDirection: TextDirection.ltr,
            style: flowText(Tk.tSm),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('account.jobTitle'),
            controller: _job,
            rtlAware: true,
            onChanged: (_) => _updateState(() {}),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('account.phone'),
            controller: _phone,
            keyboard: TextInputType.phone,
            onChanged: (_) => _updateState(() {}),
          ),
          const SizedBox(height: Tk.s4),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: FilledButton(
              onPressed: _validName && _dirty && !state.saving
                  ? () => cubit.saveProfile(
                      name: _name.text,
                      job: _job.text,
                      phone: _phone.text,
                    )
                  : null,
              child: Text(t('account.saveProfile')),
            ),
          ),
        ],
      ),
    );
  }
}
