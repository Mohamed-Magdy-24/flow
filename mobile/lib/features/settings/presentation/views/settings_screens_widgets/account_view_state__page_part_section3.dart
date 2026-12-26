part of '../settings_screens.dart';

extension _AccountViewStateParts2Section3 on _AccountViewState {
  Widget _accountViewStatePagePartSection3(dynamic me, String Function(String) t) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('account.myAccess'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          _label(t('account.roles')),
          _chips(
            ((me['roles'] as List<dynamic>?) ?? const [])
                .map((r) => t('roles.$r'))
                .toList(),
            t('account.noRoles'),
          ),
          _label(t('account.types')),
          _chips(
            (me['typeCodes'] as List<dynamic>?) ?? const [],
            t('account.noTypes'),
          ),
          _label(t('account.sites')),
          _chips(
            ((me['sites'] as List<dynamic>?) ?? const [])
                .map((s) => PayloadDto.fromDynamic(s)['code'] ?? s['nameEn'])
                .toList(),
            t('account.noSites'),
          ),
          const SizedBox(height: Tk.s3),
          Text(
            t('account.accessNote'),
            style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
          ),
        ],
      ),
    );
  }
}
