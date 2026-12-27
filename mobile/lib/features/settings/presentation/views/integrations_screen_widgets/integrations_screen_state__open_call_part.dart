part of '../integrations_screen.dart';

extension _IntegrationsScreenStateParts2 on _IntegrationsScreenState {
  void _openCall(Strings t, PayloadDto call) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Palette.surface,
      isScrollControlled: true,
      builder: (ctx) => SafeArea(
        child: ConstrainedBox(
          // Never taller than the screen: the sheet scrolls on a short
          // landscape phone instead of overflowing.
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(ctx).height * 0.9,
          ),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(Tk.s4),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  _eventLabel(t, call),
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
                const SizedBox(height: Tk.s2),
                Text(
                  '${call.value('endpointUrl') ?? ''}',
                  style: flowText(Tk.tXs, color: Palette.muted),
                  textDirection: TextDirection.ltr,
                ),
                const SizedBox(height: Tk.s3),
                Text(
                  '${t('integrations.sent')}:',
                  style: flowText(
                    Tk.tXs,
                    w: FontWeight.w600,
                    color: Palette.muted,
                  ),
                ),
                ConstrainedBox(
                  constraints: BoxConstraints(
                    maxHeight: (MediaQuery.sizeOf(context).height * 0.3).clamp(
                      96.0,
                      320.0,
                    ),
                  ),
                  child: SingleChildScrollView(
                    child: SelectableText(
                      _json(call.value('request')),
                      style: flowText(12, height: 1.45),
                      textDirection: TextDirection.ltr,
                    ),
                  ),
                ),
                const SizedBox(height: Tk.s3),
                Text(
                  '${t('integrations.received')}:',
                  style: flowText(
                    Tk.tXs,
                    w: FontWeight.w600,
                    color: Palette.muted,
                  ),
                ),
                Text(
                  call.hasValue('error')
                      ? '${call.value('error')}'
                      : '${t('common.status')}: ${call.value('responseStatus') ?? '-'}',
                  style: flowText(Tk.tSm, height: 1.5),
                  textDirection: call.hasValue('error')
                      ? null
                      : TextDirection.ltr,
                ),
                if (call.boolean('mine') == true &&
                    call.value('direction') == 'outbound' &&
                    (call.value('state') == 'dead' || call.value('state') == 'failed'))
                  Padding(
                    padding: const EdgeInsets.only(top: Tk.s4),
                    child: FilledButton(
                      onPressed: () {
                        Navigator.of(ctx).pop();
                        _replay(call);
                      },
                      child: Text(t('integrations.replay')),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
