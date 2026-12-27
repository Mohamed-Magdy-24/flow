part of '../access_request_screens.dart';

extension _AccessRequestsViewStateParts2 on _AccessRequestsViewState {
  Widget _pendingCard(PayloadDto r, AccessOptions opts) {
    final u = PayloadDto.fromDynamic(r.value('requester'));
    final hasTopAsk =
        ((r.value('roleCodes') as List?) ?? const []).isNotEmpty ||
        ((r.value('capabilityKeys') as List?) ?? const []).isNotEmpty;
    final needsTop = hasTopAsk && !_canRoles;
    final subtitle = [
      '${u.value('jobTitle') ?? ''}',
      if (u.hasValue('departmentId'))
        '${t.isAr ? u.value('departmentNameAr') : u.value('departmentNameEn')}',
      ((u.value('siteCodes') as List?) ?? const []).join(', '),
      '${u.value('email') ?? ''}',
    ].where((x) => x.isNotEmpty).join(' · ');
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${u.value('fullName') ?? ''} · ${u.value('publicId') ?? ''}',
                      style: flowText(Tk.tSm, w: FontWeight.w600),
                    ),
                    if (subtitle.isNotEmpty)
                      Text(
                        subtitle,
                        style: flowText(
                          Tk.tXs,
                          color: Palette.muted,
                          height: 1.4,
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: Tk.s2),
          Text(t('req.current'), style: flowText(Tk.tXs, color: Palette.muted)),
          const SizedBox(height: Tk.s1),
          _badges(t, [
            for (final x in (u.value('roleCodes') as List? ?? const []))
              t('roles.$x'),
            for (final x in (u.value('typeCodes') as List? ?? const []))
              _typeLabel(t, opts, '$x'),
          ]),
          const SizedBox(height: Tk.s2),
          Text(
            t('req.askedFor'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s1),
          _badges(t, _askedLabels(t, opts, r)),
          const SizedBox(height: Tk.s2),
          Text(
            '${r.value('reason') ?? ''}',
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          if (needsTop)
            Padding(
              padding: const EdgeInsets.only(top: Tk.s2),
              child: Text(
                t('req.needsTop'),
                style: flowText(Tk.tXs, color: Palette.warning),
              ),
            ),
          const SizedBox(height: Tk.s3),
          Wrap(
            alignment: WrapAlignment.end,
            spacing: Tk.s1,
            runSpacing: Tk.s1,
            children: [
              TextButton(
                onPressed: () => _reject(r),
                child: Text(t('req.reject')),
              ),
              TextButton(
                onPressed: () => _edit(r, opts),
                child: Text(t('req.edit')),
              ),
              FilledButton(
                onPressed: needsTop
                    ? null
                    : () => context.read<AccessRequestsCubit>().decide(
                        '${r.value('id')}',
                        'approve',
                        PayloadDto({}),
                        'settings.saved',
                      ),
                child: Text(t('req.approve')),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
