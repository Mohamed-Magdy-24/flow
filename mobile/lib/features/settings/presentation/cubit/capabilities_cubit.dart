import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';

import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/capabilities_state.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capability_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';

export 'package:flow_mobile/features/settings/presentation/cubit/capabilities_state.dart';

/// Per-user allow/deny on top of position roles, global or limited to one factory.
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

  final AdminRepository _admin;
  final ProfileRepository _profile;
  final String userId;
  final List<String> roleCodes;

  Future<void> load() async {
    try {
      final me = await _profile.me();
      final caps = [
        for (final capability in me.dto('catalog').list('capabilities'))
          CapabilityDto.fromPayload(capability),
      ].where((capability) => capability.enforced).toList();
      List<SettingsSiteDto> sites = const [];
      List<SettingsDepartmentDto> deptList = const [];
      try {
        sites = SettingsSiteDto.listFromPayloads(await _admin.sites());
      } catch (e, st) {
        FlowErrorLog.swallowed('capabilities', e, st);
      }
      try {
        deptList = SettingsDepartmentDto.listFromPayloads(
          (await _admin.accessOptions()).list('departments'),
        );
      } catch (e, st) {
        FlowErrorLog.swallowed('capabilities', e, st);
      }
      final cur = await _admin.capabilities(userId);
      final depts = <String>{};
      final values = <String, Map<String, String>>{};
      final orig = <String, PayloadDto>{};
      for (final override in cur.list('overrides')) {
        final dept = override.string('departmentId') ?? '';
        final scope = override.string('siteId') ?? '';
        final key = override.string('key') ?? '';
        final effect = override.string('effect') ?? '';
        orig['$key|$scope|$dept'] = PayloadDto({
          'effect': effect,
          'expiresAt': override.value('expiresAt'),
        });
        if (dept.isNotEmpty) {
          depts.add(dept);
          continue;
        }
        values[scope] = {...?values[scope], key: effect};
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

  void setDur(CapabilityDuration dur) => emit(state.copyWith(dur: dur));

  void setValue(String key, String value) => emit(
    state.copyWith(
      values: {
        ...state.values,
        state.scope: {...?state.values[state.scope], key: value},
      },
    ),
  );

  void setDept(String id, bool on) {
    final depts = {...state.depts};
    if (on) {
      depts.add(id);
    } else {
      depts.remove(id);
    }
    emit(state.copyWith(depts: depts));
  }

  PayloadDto _expiry(String id, String effect, DateTime now) {
    final stored = state.orig[id];
    if (stored != null && stored.string('effect') == effect) {
      return PayloadDto({'expiresAt': stored.value('expiresAt')});
    }
    final length = state.dur.length;
    return length == null
        ? const PayloadDto.empty()
        : PayloadDto({'expiresAt': now.toUtc().add(length).toIso8601String()});
  }

  /// Saves the overrides. Throws the original error after resetting
  /// [CapabilitiesState.saving] so the screen can say why. [now] is the save
  /// time an expiry is counted from; tests pass a fixed one.
  Future<PendingOutcome?> save({DateTime? now}) async {
    emit(state.copyWith(saving: true));
    final savedAt = now ?? DateTime.now();
    final overrides = [
      for (final entry in state.values.entries)
        for (final choice in entry.value.entries)
          if (choice.value != CapabilityValue.byDefault.wire &&
              choice.key != specific)
            PayloadDto({
              'key': choice.key,
              'effect': choice.value,
              if (entry.key.isNotEmpty) 'siteId': entry.key,
              ..._expiry('${choice.key}|${entry.key}|', choice.value, savedAt),
            }),
      for (final dept in state.depts)
        PayloadDto({
          'key': specific,
          'effect': CapabilityValue.allow.wire,
          'departmentId': dept,
          ..._expiry('$specific||$dept', CapabilityValue.allow.wire, savedAt),
        }),
    ];
    try {
      return await _admin.saveCapabilities(userId, overrides);
    } catch (e) {
      if (!isClosed) emit(state.copyWith(saving: false));
      rethrow;
    }
  }

  Future<PendingOutcome?> setReadOnly(bool on) =>
      _admin.setReadOnly(userId, on);
}
