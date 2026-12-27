part of '../signature_section.dart';

extension _SignatureViewStateParts2 on _SignatureViewState {
  Widget _row(SignatureCubit cubit, SignatureState state, PayloadDto item) {
    final active = SignatureCubit.isActive(item);
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s3),
      // Picture and words share the first line; the actions wrap under
      // them, so a narrow phone or large text never squeezes either.
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Flexible(
                child: _picture(state.images[SignatureCubit.keyOf(item)]),
              ),
              const SizedBox(width: Tk.s3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (active) FlowBadge(t('active'), tone: Tone.success),
                    Text(
                      '${item.value('label') ?? t('account.signatureTitle')}',
                      style: flowText(Tk.tSm, w: FontWeight.w600),
                    ),
                    Text(
                      active
                          ? t('account.signatureOnFile')
                          : t('account.signatureNotActive'),
                      style: flowText(
                        Tk.tXs,
                        color: Palette.muted,
                        height: 1.5,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          Wrap(
            spacing: Tk.s1,
            runSpacing: Tk.s1,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              if (item.hasValue('id')) ...[
                RoundIconButton(
                  icon: LucideIcons.pencil,
                  tooltip: t('account.signatureRename'),
                  onPressed: () {
                    if (!state.busy) _rename(cubit, item);
                  },
                ),
                RoundIconButton(
                  icon: LucideIcons.upload,
                  tooltip: t('account.signatureReplace'),
                  onPressed: () {
                    if (!state.busy) {
                      cubit.clearDraft();
                      _updateState(() {
                        _replacing = item;
                        _padEpoch++;
                      });
                    }
                  },
                ),
              ],
              if (!active && item.hasValue('id'))
                TextButton(
                  onPressed: state.busy ? null : () => cubit.activate(item),
                  child: Text(t('account.signatureActivate')),
                ),
              RoundIconButton(
                icon: LucideIcons.trash2,
                tooltip: t('account.signatureRemove'),
                onPressed: () {
                  if (!state.busy) cubit.remove(item);
                },
              ),
            ],
          ),
        ],
      ),
    );
  }
}
