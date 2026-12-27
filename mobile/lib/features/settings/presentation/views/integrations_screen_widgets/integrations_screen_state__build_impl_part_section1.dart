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
                      '${c['code']} · ${t.isAr ? c['nameAr'] ?? c['nameEn'] : c['nameEn'] ?? c['nameAr']}',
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
                  '${t('integrations.factory')}: ${t.isAr ? c['siteNameAr'] ?? c['siteNameEn'] ?? '' : c['siteNameEn'] ?? c['siteNameAr'] ?? ''}',
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
              ],
              if (c['endpoints'] is List &&
                  c.list('endpoints').isNotEmpty) ...[
                const SizedBox(height: Tk.s2),
                for (final e in c.list('endpoints'))
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      '${e['url'] ?? ''}',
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
