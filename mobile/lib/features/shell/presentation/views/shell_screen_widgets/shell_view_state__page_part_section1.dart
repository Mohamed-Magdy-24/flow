part of '../shell_screen.dart';

extension _ShellViewStateParts2Section1 on _ShellViewState {
  Widget _shellViewStatePagePartSection1(Strings t) {
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s4),
        child: LayoutBuilder(
          builder: (context, box) {
            final statusPicker = FlowPicker(
              label: t('common.status'),
              placeholder: t('common.all'),
              value: _st.status.isEmpty ? null : _st.status,
              options: () => {
                '': t('common.all'),
                for (final c in const [
                  'DRAFT',
                  'IN_REVIEW',
                  'RETURNED',
                  'RETURNED_TO_ADMIN',
                  'AT_PURCHASING',
                  'APPROVED',
                  'PAID',
                  'CANCELLED',
                ])
                  c: t(c),
              },
              onChanged: (v) => _cubit.filter(status: v),
            );
            final typePicker = FlowPicker(
              label: t('common.type'),
              placeholder: t('common.all'),
              value: _st.type.isEmpty ? null : _st.type,
              options: () => {
                '': t('common.all'),
                for (final ty in _types)
                  '${ty.value('code')}':
                      '${t.isAr ? ty.value('nameAr') ?? ty.value('nameEn') : ty.value('nameEn') ?? ty.value('nameAr') ?? ty.value('code')}',
              },
              onChanged: (v) => _cubit.filter(type: v),
            );
            if (box.maxWidth < 360) {
              return Column(
                children: [
                  statusPicker,
                  const SizedBox(height: Tk.s3),
                  typePicker,
                ],
              );
            }
            return Row(
              children: [
                Expanded(child: statusPicker),
                const SizedBox(width: Tk.s3),
                Expanded(child: typePicker),
              ],
            );
          },
        ),
      ),
    );
  }
}
