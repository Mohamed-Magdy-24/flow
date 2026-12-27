part of '../capabilities_cubit.dart';

class CapabilitiesCubit extends Cubit<CapabilitiesState> {
  CapabilitiesCubit(
    this._admin,
    this._profile, {
    required this.userId,
    required this.roleCodes,
  }) : super(const CapabilitiesState()) {
    load();
  }

  static const global = '';
  static const specific = 'departments.viewSpecific';
  static const durations = {
    'none': null,
    'day': Duration(days: 1),
    'week': Duration(days: 7),
    'month': Duration(days: 30),
  };

  final AdminRepository _admin;
  final ProfileRepository _profile;
  final String userId;
  final List<dynamic> roleCodes;

  Future<void> load() async {
    try {
      final me = await _profile.me();
      final caps =
          (((PayloadDto.fromDynamic(me.value('catalog'))['capabilities']
                          as List<dynamic>?) ??
                      const [])
                  .map(PayloadDto.fromDynamic)
                  .toList())
              .where((c) => c.boolean('enforced') == true)
              .toList();
      List<PayloadDto> sites = const [];
      List<PayloadDto> deptList = const [];
      try {
        sites = await _admin.sites();
      } catch (e, st) {
        FlowErrorLog.swallowed('capabilities', e, st);
      }
      try {
        deptList = (await _admin.accessOptions()).list('departments');
      } catch (e, st) {
        FlowErrorLog.swallowed('capabilities', e, st);
      }
      final cur = await _admin.capabilities(userId);
      final depts = <String>{};
      final values = <String, Map<String, String>>{};
      final orig = <String, PayloadDto>{};
      for (final o
          in ((cur.value('overrides') as List?) ?? const [])
              .map(PayloadDto.fromDynamic)
              .toList()) {
        final dept = '${o.value('departmentId') ?? ''}';
        final scope = '${o.value('siteId') ?? ''}';
        orig['${o.value('key')}|$scope|$dept'] = PayloadDto({
          'effect': '${o.value('effect')}',
          'expiresAt': o.value('expiresAt'),
        });
        if (dept.isNotEmpty) {
          depts.add(dept);
          continue;
        }
        values[scope] = {...?values[scope], '${o.value('key')}': '${o.value('effect')}'};
      }
      if (!isClosed) {
        emit(
          state.copyWith(
            loading: false,
            caps: caps,
            sites: sites,
            deptList: deptList,
            depts: depts,
            values: values,
            orig: orig,
          ),
        );
      }
    } catch (e) {
      if (!isClosed) emit(state.copyWith(loading: false, error: e));
    }
  }

  void setScope(String scope) => emit(state.copyWith(scope: scope));

  void setDur(String dur) => emit(state.copyWith(dur: dur));

  void setValue(String key, String value) => emit(
    state.copyWith(
      values: {
        ...state.values,
        state.scope: {...?state.values[state.scope], key: value},
      },
    ),
  );

  void setDept(String id, bool on) =>
      emit(state.copyWith(depts: {...state.depts}..toggle(id, on)));

  bool heldByRole(PayloadDto c) =>
      c.boolean('everyone') == true ||
      ((c.value('roles') as List?) ?? const []).any(roleCodes.contains);

  bool defaultState(PayloadDto c) {
    if (state.scope == global) return heldByRole(c);
    final g = state.values[global]?['${c.value('key')}'];
    if (g == 'allow') return true;
    if (g == 'deny') return false;
    return heldByRole(c);
  }

  PayloadDto _expiry(String id, String effect) {
    final o = state.orig[id];
    if (o != null && o.value('effect') == effect) {
      return PayloadDto({'expiresAt': o.value('expiresAt')});
    }
    final d = durations[state.dur];
    return d == null
        ? const PayloadDto.empty()
        : PayloadDto({
            'expiresAt': DateTime.now().toUtc().add(d).toIso8601String(),
          });
  }

  /// Saves the overrides. Throws the original error after resetting [CapabilitiesState.saving] so the screen can say why.
  Future<void> save() async {
    emit(state.copyWith(saving: true));
    final overrides = [
      for (final e in state.values.entries)
        for (final kv in e.value.entries)
          if (kv.value != 'default' && kv.key != specific)
            PayloadDto({
              'key': kv.key,
              'effect': kv.value,
              if (e.key.isNotEmpty) 'siteId': e.key,
              ..._expiry('${kv.key}|${e.key}|', kv.value),
            }),
      for (final d in state.depts)
        PayloadDto({
          'key': specific,
          'effect': 'allow',
          'departmentId': d,
          ..._expiry('$specific||$d', 'allow'),
        }),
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
