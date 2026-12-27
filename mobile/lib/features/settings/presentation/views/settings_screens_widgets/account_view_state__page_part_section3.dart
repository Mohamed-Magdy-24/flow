part of '../settings_screens.dart';

extension _AccountViewStateParts2Section3 on _AccountViewState {
  Widget _accountViewStatePagePartSection3(PayloadDto me, Strings t) {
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
            ((me.value('roles') as List<dynamic>?) ?? const [])
                .map((r) => t('roles.$r'))
                .toList(),
            t('account.noRoles'),
          ),
          _label(t('account.types')),
          _chips(
            (me.value('typeCodes') as List<dynamic>?) ?? const [],
            t('account.noTypes'),
          ),
          _label(t('account.sites')),
          _chips(
            ((me.value('sites') as List<dynamic>?) ?? const [])
                .map((s) => PayloadDto.fromDynamic(s)['code'] ?? s.value('nameEn'))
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
