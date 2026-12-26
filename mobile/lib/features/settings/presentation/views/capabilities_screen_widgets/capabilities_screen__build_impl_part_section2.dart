part of '../capabilities_screen.dart';

extension _CapabilitiesScreenParts2Section2 on CapabilitiesScreen {
  Widget _capabilitiesScreenBuildImplPartSection2(
    BuildContext context,
    String Function(String) t,
  ) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(LucideIcons.lock, size: 16),
              const SizedBox(width: Tk.s2),
              Expanded(
                child: Text(
                  t('capabilities.readOnly'),
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ),
            ],
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('capabilities.readOnlyHint'),
            style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s2),
          Wrap(
            spacing: Tk.s2,
            children: [
              OutlinedButton(
                onPressed: () => _readOnly(context, true),
                child: Text(t('capabilities.readOnlyOn')),
              ),
              OutlinedButton(
                onPressed: () => _readOnly(context, false),
                child: Text(t('capabilities.readOnlyOff')),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
