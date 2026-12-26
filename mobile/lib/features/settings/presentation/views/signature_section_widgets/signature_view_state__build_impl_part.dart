part of '../signature_section.dart';

extension _SignatureViewStateParts3 on _SignatureViewState {
  Widget _buildImpl(BuildContext context) {
    final cubit = context.read<SignatureCubit>();
    return BlocSelector<SignatureCubit, SignatureState, SignatureState>(selector: (state) => state, builder: (context, state) => FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              t('account.signatureTitle'),
              style: flowText(Tk.tMd, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s1),
            Text(
              t('account.signatureBody'),
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
            if (state.loading)
              const Padding(
                padding: EdgeInsets.only(top: Tk.s3),
                child: FlowLoadingView(size: 56),
              )
            else if (state.failure != null)
              Padding(
                padding: const EdgeInsets.only(top: Tk.s3),
                child: FlowFailed(
                  message: state.failure!.sentence(t),
                  onRetry: cubit.load,
                  retryLabel: t('retry'),
                ),
              )
            else if (state.items.isEmpty)
              Padding(
                padding: const EdgeInsets.only(top: Tk.s3),
                child: Text(
                  t('account.signatureNone'),
                  style: flowText(Tk.tSm, color: Palette.muted),
                ),
              )
            else
              for (final item in state.items) _row(cubit, state, item),
            const SizedBox(height: Tk.s4),
            SignaturePad(
              key: ValueKey(_padEpoch),
              t: t,
              onChanged: cubit.draftDrawn,
            ),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: TextButton.icon(
                onPressed: state.busy ? null : _uploadPhoto,
                icon: const Icon(LucideIcons.upload, size: 16),
                label: Text(t('actionsSignatureUpload')),
              ),
            ),
            if (state.draft != null) ...[
              const SizedBox(height: Tk.s2),
              // The extracted signature alone, exactly as it will be stored.
              _picture(state.draft, height: 88),
            ],
            if (_replacing == null) ...[
              const SizedBox(height: Tk.s3),
              FlowField(
                label: t('account.signatureLabel'),
                hint: t('account.signatureLabelPlaceholder'),
                controller: _label,
                rtlAware: true,
              ),
              Material(
                type: MaterialType.transparency,
                child: CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  controlAffinity: ListTileControlAffinity.leading,
                  title: Text(
                    t('account.signatureActivateOnAdd'),
                    style: flowText(Tk.tSm),
                  ),
                  value: _activateOnAdd,
                  onChanged: (v) =>
                      _updateState(() => _activateOnAdd = v ?? false),
                ),
              ),
            ] else
              Padding(
                padding: const EdgeInsets.only(top: Tk.s3),
                child: Text(
                  t('account.signatureReplaceTitle')
                      .replaceAll('{label}', '${_replacing!['label'] ?? ''}'),
                  style: flowText(Tk.tSm, color: Palette.muted),
                ),
              ),
            const SizedBox(height: Tk.s3),
            Wrap(
              spacing: Tk.s2,
              runSpacing: Tk.s2,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                FilledButton(
                  onPressed: state.draft == null || state.busy
                      ? null
                      : () async {
                          await cubit.saveDraft(
                            label: _label.text,
                            activate: _activateOnAdd,
                            replacingId: _replacing?['id']?.toString(),
                          );
                          if (_isMounted) {
                            _updateState(() {
                              _replacing = null;
                              _label.clear();
                            });
                          }
                        },
                  child: Text(
                    _replacing == null
                        ? t('account.signatureSave')
                        : t('account.signatureReplace'),
                  ),
                ),
                if (_replacing != null)
                  TextButton(
                    onPressed: state.busy
                        ? null
                        : () {
                            cubit.clearDraft();
                            _updateState(() => _replacing = null);
                          },
                    child: Text(t('cancel')),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
