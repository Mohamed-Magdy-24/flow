part of '../integrations_screen.dart';

extension _IntegrationsScreenStateParts3Section1 on _IntegrationsScreenState {
  Widget _integrationsScreenStateBuildImplPartSection1(PayloadDto c, Strings t) {
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s3),
        child: FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      '${c.value('code')} · ${t.isAr ? c.value('nameAr') ?? c.value('nameEn') : c.value('nameEn') ?? c.value('nameAr')}',
                      style: flowText(Tk.tMd, w: FontWeight.w600),
                    ),
                  ),
                  FlowBadge(
                    c.boolean('enabled') == true
                        ? t('common.active')
                        : t('common.inactive'),
                    tone: c.boolean('enabled') == true ? Tone.success : Tone.neutral,
                  ),
                ],
              ),
              if (c.hasValue('siteId')) ...[
                const SizedBox(height: Tk.s2),
                Text(
                  '${t('integrations.factory')}: ${t.isAr ? c.value('siteNameAr') ?? c.value('siteNameEn') ?? '' : c.value('siteNameEn') ?? c.value('siteNameAr') ?? ''}',
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
              ],
              if (c.value('endpoints') is List &&
                  c.list('endpoints').isNotEmpty) ...[
                const SizedBox(height: Tk.s2),
                for (final e in c.list('endpoints'))
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      '${e.value('url') ?? ''}',
                      style: flowText(Tk.tXs, color: Palette.muted),
                      textDirection: TextDirection.ltr,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
