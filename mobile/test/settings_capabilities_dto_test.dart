import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/capabilities_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capabilities_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capability_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';
import 'package:flutter_test/flutter_test.dart';

const _en = Strings('en');

void main() {
  group('capability DTOs', () {
    test('area, value and duration carry their keys; unknown stays known', () {
      expect(CapabilityArea.fromWire('archive'), CapabilityArea.archive);
      expect(CapabilityArea.fromWire('new-area'), CapabilityArea.other);
      expect(CapabilityValue.fromWire('allow'), CapabilityValue.allow);
      expect(CapabilityValue.fromWire('maybe'), isNull);
      expect(CapabilityValue.fromWire(null), isNull);
      expect(CapabilityDuration.week.length, const Duration(days: 7));
      expect(CapabilityDuration.none.length, isNull);
      expect(CapabilityDuration.day.labelKey, 'g.dur.day');
    });

    test('heldByRole follows everyone and the role list', () {
      final cap = CapabilityDto.fromPayload(
        const PayloadDto({
          'key': 'archive.upload',
          'area': 'archive',
          'enforced': true,
          'roles': ['dept_manager'],
        }),
      );
      expect(cap.heldByRole(['standard_user']), isFalse);
      expect(cap.heldByRole(['dept_manager']), isTrue);
      expect(cap.nameKey, 'capabilities.name.archive.upload');
      expect(cap.areaLabelKey, 'capabilities.area.archive');
    });
  });

  group('CapabilitiesViewDto', () {
    CapabilityDto cap(String key, String area, {bool everyone = false}) =>
        CapabilityDto.fromPayload(
          PayloadDto({
            'key': key,
            'area': area,
            'enforced': true,
            'everyone': everyone,
            'roles': ['dept_manager'],
          }),
        );

    CapabilitiesViewDto view(CapabilitiesState state) =>
        CapabilitiesViewDto.fromState(
          state,
          roleCodes: const ['standard_user'],
          strings: _en,
          specificKey: CapabilitiesCubit.specific,
          globalScope: CapabilitiesCubit.global,
        );

    test('groups in catalogue order and leaves the specific key out', () {
      final dto = view(
        CapabilitiesState(
          loading: false,
          caps: [
            cap('archive.upload', 'archive'),
            cap(CapabilitiesCubit.specific, 'visibility'),
            cap('documents.view', 'documents', everyone: true),
            cap('archive.delete', 'archive'),
          ],
          values: const {
            '': {'archive.upload': 'allow'},
          },
        ),
      );
      expect(dto.groups.map((g) => g.areaWire), ['archive', 'documents']);
      expect(dto.groups.first.rows.map((r) => r.capability.key), [
        'archive.upload',
        'archive.delete',
      ]);
      expect(dto.groups.first.rows.first.current, CapabilityValue.allow);
      expect(dto.groups.first.rows.last.current, CapabilityValue.byDefault);
      // Not held by role: the default chip says so.
      expect(
        dto.groups.first.rows.last.defaultLabel,
        contains(_en('capabilities.hasNot')),
      );
      // Everyone holds it: the default chip says has.
      expect(
        dto.groups.last.rows.single.defaultLabel,
        contains(_en('capabilities.has')),
      );
    });

    test('a factory scope default follows the global override', () {
      final dto = view(
        CapabilitiesState(
          loading: false,
          caps: [cap('archive.upload', 'archive')],
          scope: 's1',
          values: const {
            '': {'archive.upload': 'allow'},
            's1': {'archive.upload': 'maybe'},
          },
        ),
      );
      final row = dto.groups.single.rows.single;
      expect(row.current, isNull);
      expect(row.defaultLabel, contains(_en('capabilities.has')));
    });

    test('departments card shows only under visibility with departments', () {
      final dto = view(
        CapabilitiesState(
          loading: false,
          caps: [cap('documents.view', 'visibility')],
          deptList: const [
            SettingsDepartmentDto(id: 'd1', nameAr: null, nameEn: 'Finance'),
          ],
          depts: const {'d1'},
        ),
      );
      expect(dto.groups.single.showDepartments, isTrue);
      expect(dto.selectedDepartments, {'d1'});
    });
  });
}
