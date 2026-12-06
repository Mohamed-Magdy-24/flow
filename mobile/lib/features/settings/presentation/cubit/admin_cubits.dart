import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// What the access screen needs: the people and the types, factories and departments they can get.
class AccessData {
  const AccessData(this.users, this.options);
  final JsonMap users;
  final JsonMap options;
}

/// Account access list: loads people and options together, reloads after a save.
class AccessCubit extends Cubit<ResourceState<AccessData>> {
  AccessCubit(this._repo) : super(const ResourceLoading()) {
    reload();
  }
  final AdminRepository _repo;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final r = await Future.wait([_repo.accessUsers(), _repo.accessOptions()]);
      if (!isClosed) emit(ResourceLoaded(AccessData(r[0], r[1])));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }
}

/// Users list. Sites and departments load alongside, each falling back to empty, and are awaited only when a sheet opens.
class UsersCubit extends Cubit<ResourceState<List<JsonMap>>> {
  UsersCubit(this._repo, {required this.includeDisabled}) : super(const ResourceLoading()) {
    sites = _repo.sites().catchError((_) => <JsonMap>[]);
    depts = _repo.accessOptions().then((m) => m.list('departments')).catchError((_) => <JsonMap>[]);
    reload();
  }
  final AdminRepository _repo;
  final bool includeDisabled;
  late final Future<List<JsonMap>> sites;
  late final Future<List<JsonMap>> depts;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final users = await _repo.users(includeDisabled: includeDisabled);
      if (!isClosed) emit(ResourceLoaded(users));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }
}

/// Factories list: loads the sites, reloads after a create or edit.
class FactoriesCubit extends Cubit<ResourceState<List<JsonMap>>> {
  FactoriesCubit(this._repo) : super(const ResourceLoading()) {
    reload();
  }
  final AdminRepository _repo;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final items = await _repo.sites();
      if (!isClosed) emit(ResourceLoaded(items));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }
}

/// Document types list: loads once per screen; a fresh screen reloads.
class DocTypesCubit extends Cubit<ResourceState<List<JsonMap>>> {
  DocTypesCubit(this._repo) : super(const ResourceLoading()) {
    reload();
  }
  final AdminRepository _repo;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final items = await _repo.documentTypes();
      if (!isClosed) emit(ResourceLoaded(items));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }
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
    this.dur = 'none',
    this.depts = const {},
    this.values = const {},
    this.orig = const {},
    this.saving = false,
  });

  final bool loading;
  final Object? error;
  final List<JsonMap> caps, sites, deptList;
  final String scope, dur;
  final Set<String> depts;

  /// scope (site id or '' for global) -> capability key -> default|allow|deny.
  final Map<String, Map<String, String>> values;

  /// key|site|department -> what is stored now, so an unchanged grant keeps its own end date.
  final Map<String, JsonMap> orig;
  final bool saving;

  CapabilitiesState copyWith({
    bool? loading,
    Object? error,
    List<JsonMap>? caps,
    List<JsonMap>? sites,
    List<JsonMap>? deptList,
    String? scope,
    String? dur,
    Set<String>? depts,
    Map<String, Map<String, String>>? values,
    Map<String, JsonMap>? orig,
    bool? saving,
  }) =>
      CapabilitiesState(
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
class CapabilitiesCubit extends Cubit<CapabilitiesState> {
  CapabilitiesCubit(this._admin, this._profile, {required this.userId, required this.roleCodes}) : super(const CapabilitiesState()) {
    load();
  }

  static const global = '';
  static const specific = 'departments.viewSpecific';
  static const durations = {'none': null, 'day': Duration(days: 1), 'week': Duration(days: 7), 'month': Duration(days: 30)};

  final AdminRepository _admin;
  final ProfileRepository _profile;
  final String userId;
  final List<dynamic> roleCodes;

  Future<void> load() async {
    try {
      final me = await _profile.me();
      final caps = ((((me['catalog'] as Map<String, dynamic>?)?['capabilities'] as List<dynamic>?) ?? const []).cast<JsonMap>()).where((c) => c['enforced'] == true).toList();
      List<JsonMap> sites = const [];
      List<JsonMap> deptList = const [];
      try {
        sites = await _admin.sites();
      } catch (_) {}
      try {
        deptList = (await _admin.accessOptions()).list('departments');
      } catch (_) {}
      final cur = await _admin.capabilities(userId);
      final depts = <String>{};
      final values = <String, Map<String, String>>{};
      final orig = <String, JsonMap>{};
      for (final o in ((cur['overrides'] as List?) ?? const []).cast<JsonMap>()) {
        final dept = '${o['departmentId'] ?? ''}';
        final scope = '${o['siteId'] ?? ''}';
        orig['${o['key']}|$scope|$dept'] = {'effect': '${o['effect']}', 'expiresAt': o['expiresAt']};
        if (dept.isNotEmpty) {
          depts.add(dept);
          continue;
        }
        values[scope] = {...?values[scope], '${o['key']}': '${o['effect']}'};
      }
      if (!isClosed) emit(state.copyWith(loading: false, caps: caps, sites: sites, deptList: deptList, depts: depts, values: values, orig: orig));
    } catch (e) {
      if (!isClosed) emit(state.copyWith(loading: false, error: e));
    }
  }

  void setScope(String scope) => emit(state.copyWith(scope: scope));

  void setDur(String dur) => emit(state.copyWith(dur: dur));

  void setValue(String key, String value) => emit(state.copyWith(values: {...state.values, state.scope: {...?state.values[state.scope], key: value}}));

  void setDept(String id, bool on) => emit(state.copyWith(depts: {...state.depts}..toggle(id, on)));

  bool heldByRole(JsonMap c) => c['everyone'] == true || ((c['roles'] as List?) ?? const []).any(roleCodes.contains);

  bool defaultState(JsonMap c) {
    if (state.scope == global) return heldByRole(c);
    final g = state.values[global]?['${c['key']}'];
    if (g == 'allow') return true;
    if (g == 'deny') return false;
    return heldByRole(c);
  }

  JsonMap _expiry(String id, String effect) {
    final o = state.orig[id];
    if (o != null && o['effect'] == effect) return o['expiresAt'] == null ? const {} : {'expiresAt': o['expiresAt']};
    final d = durations[state.dur];
    return d == null ? const {} : {'expiresAt': DateTime.now().toUtc().add(d).toIso8601String()};
  }

  /// Saves the overrides. Throws the original error after resetting [CapabilitiesState.saving] so the screen can say why.
  Future<void> save() async {
    emit(state.copyWith(saving: true));
    final overrides = [
      for (final e in state.values.entries)
        for (final kv in e.value.entries)
          if (kv.value != 'default' && kv.key != specific) {'key': kv.key, 'effect': kv.value, if (e.key.isNotEmpty) 'siteId': e.key, ..._expiry('${kv.key}|${e.key}|', kv.value)},
      for (final d in state.depts) {'key': specific, 'effect': 'allow', 'departmentId': d, ..._expiry('$specific||$d', 'allow')},
    ];
    try {
      await _admin.saveCapabilities(userId, overrides);
    } catch (e) {
      if (!isClosed) emit(state.copyWith(saving: false));
      rethrow;
    }
  }

  Future<void> setReadOnly(bool on) => _admin.setReadOnly(userId, on);
}

extension<T> on Set<T> {
  void toggle(T value, bool on) => on ? add(value) : remove(value);
}
