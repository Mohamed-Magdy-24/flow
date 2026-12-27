import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capability_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';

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
    this.values = const {},
    this.orig = const {},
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

  /// scope (site id or '' for global) -> capability key -> default|allow|deny.
  final Map<String, Map<String, String>> values;

  /// key|site|department -> what is stored now, so an unchanged grant keeps its own end date.
  final Map<String, PayloadDto> orig;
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
    Map<String, Map<String, String>>? values,
    Map<String, PayloadDto>? orig,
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
