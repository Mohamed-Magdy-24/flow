part of '../integrations_screen.dart';

extension _IntegrationsScreenStateParts3Section1 on _IntegrationsScreenState {
  Widget _integrationsScreenStateBuildImplPartSection1(dynamic c, dynamic t) {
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
                    c['enabled'] == true
                        ? t('common.active')
                        : t('common.inactive'),
                    tone: c['enabled'] == true ? Tone.success : Tone.neutral,
                  ),
                ],
              ),
              if (c['siteId'] != null) ...[
                const SizedBox(height: Tk.s2),
                Text(
                  '${t('integrations.factory')}: ${t.isAr ? c['siteNameAr'] ?? c['siteNameEn'] ?? '' : c['siteNameEn'] ?? c['siteNameAr'] ?? ''}',
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
              ],
              if (c['endpoints'] is List &&
                  (c['endpoints'] as List).isNotEmpty) ...[
                const SizedBox(height: Tk.s2),
                for (final e in (c['endpoints'] as List).whereType<Map>())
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
