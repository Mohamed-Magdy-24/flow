import 'package:flow_mobile/features/settings/presentation/dtos/capability_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';

/// The chosen effect per capability per scope: scope (site id or ''
/// for global) -> capability key -> default|allow|deny.
final class CapabilityValues {
  const CapabilityValues([this._byScope = const {}]);

  const CapabilityValues.empty() : _byScope = const {};

  final Map<String, Map<String, String>> _byScope;

  String? effectAt(String scope, String key) => _byScope[scope]?[key];

  CapabilityValues withValue(String scope, String key, String effect) =>
      CapabilityValues({
        ..._byScope,
        scope: {...?_byScope[scope], key: effect},
      });

  /// Every chosen effect, flattened for the save.
  Iterable<({String scope, String key, String effect})> get choices sync* {
    for (final scope in _byScope.entries) {
      for (final choice in scope.value.entries) {
        yield (scope: scope.key, key: choice.key, effect: choice.value);
      }
    }
  }
}

/// What is stored now, by each override's own key, so an unchanged
/// grant keeps its stored end date on save.
final class StoredCapabilityOverrides {
  const StoredCapabilityOverrides([this._byKey = const {}]);

  const StoredCapabilityOverrides.empty() : _byKey = const {};

  factory StoredCapabilityOverrides.of(
    Iterable<CapabilityOverrideDto> overrides,
  ) => StoredCapabilityOverrides({
    for (final override in overrides) override.mapKey: override,
  });

  final Map<String, CapabilityOverrideDto> _byKey;

  CapabilityOverrideDto? operator [](String mapKey) => _byKey[mapKey];
}

/// Everything the capabilities screen edits for one person.
class CapabilitiesState {
  const CapabilitiesState({
    this.loading = true,
    this.error,
    this.caps = const [],
    this.sites = const [],
    this.deptList = const [],
    this.scope = '',
    this.dur = CapabilityDuration.none,
    this.depts = const {},
    this.values = const CapabilityValues.empty(),
    this.orig = const StoredCapabilityOverrides.empty(),
    this.saving = false,
  });

  final bool loading;
  final Object? error;
  final List<CapabilityDto> caps;
  final List<SettingsSiteDto> sites;
  final List<SettingsDepartmentDto> deptList;
  final String scope;
  final CapabilityDuration dur;
  final Set<String> depts;

  final CapabilityValues values;
  final StoredCapabilityOverrides orig;
  final bool saving;

  CapabilitiesState copyWith({
    bool? loading,
    Object? error,
    List<CapabilityDto>? caps,
    List<SettingsSiteDto>? sites,
    List<SettingsDepartmentDto>? deptList,
    String? scope,
    CapabilityDuration? dur,
    Set<String>? depts,
    CapabilityValues? values,
    StoredCapabilityOverrides? orig,
    bool? saving,
  }) => CapabilitiesState(
    loading: loading ?? this.loading,
    error: error,
    caps: caps ?? this.caps,
    sites: sites ?? this.sites,
    deptList: deptList ?? this.deptList,
    scope: scope ?? this.scope,
    dur: dur ?? this.dur,
    depts: depts ?? this.depts,
    values: values ?? this.values,
    orig: orig ?? this.orig,
    saving: saving ?? this.saving,
  );
}
