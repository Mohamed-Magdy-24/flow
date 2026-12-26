part of '../capabilities_cubit.dart';

/// Everything the capabilities screen edits for one person.
class CapabilitiesState {
  const CapabilitiesState({
    this.loading = true,
    this.error,
    this.caps = const [],
    this.sites = const [],
    this.deptList = const [],
    this.scope = '',
    this.dur = 'none',
    this.depts = const {},
    this.values = const {},
    this.orig = const {},
    this.saving = false,
  });

  final bool loading;
  final Object? error;
  final List<PayloadDto> caps, sites, deptList;
  final String scope, dur;
  final Set<String> depts;

  /// scope (site id or '' for global) -> capability key -> default|allow|deny.
  final Map<String, Map<String, String>> values;

  /// key|site|department -> what is stored now, so an unchanged grant keeps its own end date.
  final Map<String, PayloadDto> orig;
  final bool saving;

  CapabilitiesState copyWith({
    bool? loading,
    Object? error,
    List<PayloadDto>? caps,
    List<PayloadDto>? sites,
    List<PayloadDto>? deptList,
    String? scope,
    String? dur,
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

/// Per-user allow/deny on top of position roles, global or limited to one factory.
