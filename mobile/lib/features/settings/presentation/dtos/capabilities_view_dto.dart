import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/capabilities_state.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capability_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';

/// One capability row: the capability, the override chosen at the current
/// scope, and the default chip's finished label.
class CapabilityRowDto {
  const CapabilityRowDto({
    required this.capability,
    required this.current,
    required this.defaultLabel,
  });

  final CapabilityDto capability;

  /// Null only for a stored value this app does not know.
  final CapabilityValue? current;
  final String defaultLabel;

  String labelFor(CapabilityValue value, Strings strings) =>
      value == CapabilityValue.byDefault
      ? defaultLabel
      : strings(value.labelKey);
}

/// The capabilities under one area heading, in catalogue order.
class CapabilityAreaGroupDto {
  const CapabilityAreaGroupDto({
    required this.areaWire,
    required this.area,
    required this.labelKey,
    required this.rows,
    required this.showDepartments,
  });

  final String areaWire;
  final CapabilityArea area;
  final String labelKey;
  final List<CapabilityRowDto> rows;

  /// The department picker sits under the visibility area, when the
  /// installation has departments to pick from.
  final bool showDepartments;
}

/// Everything the capabilities screen prints, grouped and labelled once from
/// the cubit state. The department-visibility capability is edited through
/// the department picker, never as a row, so it is left out of the groups.
class CapabilitiesViewDto {
  const CapabilitiesViewDto({
    required this.groups,
    required this.sites,
    required this.departments,
    required this.selectedDepartments,
  });

  factory CapabilitiesViewDto.fromState(
    CapabilitiesState state, {
    required List<String> roleCodes,
    required Strings strings,
    required String specificKey,
    required String globalScope,
  }) {
    final grouped = <String, List<CapabilityRowDto>>{};
    final areas = <String, CapabilityDto>{};
    for (final capability in state.caps) {
      if (capability.key == specificKey) continue;
      areas.putIfAbsent(capability.areaWire, () => capability);
      grouped
          .putIfAbsent(capability.areaWire, () => [])
          .add(
            CapabilityRowDto(
              capability: capability,
              current: CapabilityValue.fromWire(
                state.values.effectAt(state.scope, capability.key) ??
                    CapabilityValue.byDefault.wire,
              ),
              defaultLabel: strings(CapabilityValue.byDefault.labelKey)
                  .replaceAll(
                    '{state}',
                    _defaultState(
                          capability,
                          state,
                          roleCodes,
                          globalScope: globalScope,
                        )
                        ? strings('capabilities.has')
                        : strings('capabilities.hasNot'),
                  ),
            ),
          );
    }
    return CapabilitiesViewDto(
      groups: [
        for (final entry in grouped.entries)
          CapabilityAreaGroupDto(
            areaWire: entry.key,
            area: areas[entry.key]!.area,
            labelKey: areas[entry.key]!.areaLabelKey,
            rows: entry.value,
            showDepartments:
                entry.key == CapabilityArea.visibility.wire &&
                state.deptList.isNotEmpty,
          ),
      ],
      sites: state.sites,
      departments: state.deptList,
      selectedDepartments: state.depts,
    );
  }

  final List<CapabilityAreaGroupDto> groups;
  final List<SettingsSiteDto> sites;
  final List<SettingsDepartmentDto> departments;
  final Set<String> selectedDepartments;

  /// Whether "default" currently grants [capability] at the chosen scope:
  /// the global override decides for a factory scope, else the roles do.
  static bool _defaultState(
    CapabilityDto capability,
    CapabilitiesState state,
    List<String> roleCodes, {
    required String globalScope,
  }) {
    if (state.scope == globalScope) return capability.heldByRole(roleCodes);
    final global = state.values.effectAt(globalScope, capability.key);
    if (global == CapabilityValue.allow.wire) return true;
    if (global == CapabilityValue.deny.wire) return false;
    return capability.heldByRole(roleCodes);
  }
}
