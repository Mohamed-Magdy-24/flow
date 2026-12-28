import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';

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
        for (final capability in me.catalogCapabilities)
          CapabilityDto.fromCatalog(capability),
      ].where((capability) => capability.enforced).toList();
      List<SettingsSiteDto> sites = const [];
      List<SettingsDepartmentDto> deptList = const [];
      try {
        sites = SettingsSiteDto.listFromSites(await _admin.sites());
      } catch (e, st) {
        FlowErrorLog.swallowed('capabilities', e, st);
      }
      try {
        deptList = (await _admin.accessOptions()).departments;
      } catch (e, st) {
        FlowErrorLog.swallowed('capabilities', e, st);
      }
      final cur = await _admin.capabilities(userId);
      final depts = <String>{};
      var values = const CapabilityValues.empty();
      for (final override in cur) {
        final dept = override.departmentId ?? '';
        if (dept.isNotEmpty) {
          depts.add(dept);
          continue;
        }
        values = values.withValue(
          override.siteId ?? '',
          override.key,
          override.effect,
        );
      }
      final orig = StoredCapabilityOverrides.of(cur);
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
    state.copyWith(values: state.values.withValue(state.scope, key, value)),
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

  /// The end date a saved override carries: an unchanged grant keeps
  /// its stored one; a changed one ends after the chosen duration, or
  /// never (no expiry key at all) when no duration was chosen.
  CapabilityOverrideDto _withExpiry(CapabilityOverrideDto draft, DateTime now) {
    final stored = state.orig[draft.mapKey];
    if (stored != null && stored.effect == draft.effect) {
      return draft.withExpiry(stored.expiresAt, include: true);
    }
    final length = state.dur.length;
    return length == null
        ? draft
        : draft.withExpiry(
            now.toUtc().add(length).toIso8601String(),
            include: true,
          );
  }

  /// Saves the overrides. Throws the original error after resetting
  /// [CapabilitiesState.saving] so the screen can say why. [now] is the save
  /// time an expiry is counted from; tests pass a fixed one.
  Future<PendingOutcome?> save({DateTime? now}) async {
    emit(state.copyWith(saving: true));
    final savedAt = now ?? DateTime.now();
    final overrides = [
      for (final choice in state.values.choices)
        if (choice.effect != CapabilityValue.byDefault.wire &&
            choice.key != specific)
          _withExpiry(
            CapabilityOverrideDto(
              key: choice.key,
              effect: choice.effect,
              siteId: choice.scope.isEmpty ? null : choice.scope,
            ),
            savedAt,
          ),
      for (final dept in state.depts)
        _withExpiry(
          CapabilityOverrideDto(
            key: specific,
            effect: CapabilityValue.allow.wire,
            departmentId: dept,
          ),
          savedAt,
        ),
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
