import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_dtos.dart';

/// The admin repository's cycle surface: the board, its versions and
/// health, and the writes behind them. Every answer is parsed into
/// its typed DTO here, once; widgets never see the server payload.
class AdminCyclesGateway {
  const AdminCyclesGateway(this._api);
  final ApiClient _api;

  Future<List<CycleCanvasDto>> cycles() async => [
    for (final row in (await _api.getDto(ApiPaths.adminCycles)).list('items'))
      CycleCanvasDto.fromPayload(SettingsPayload(row)),
  ];
  Future<CycleBoardDto> saveCycle(
    String id,
    CycleCanvasSaveDto definition,
  ) async => CycleBoardDto.fromCanvas(
    SettingsPayload(
      await _api.putDto(ApiPaths.adminCycle(id), definition.toJson()),
    ),
  );
  Future<CycleBoardDto> autobuildCycle({
    required List<String> roles,
    num? threshold,
    String? thresholdRole,
  }) async => CycleBoardDto.fromCanvas(
    SettingsPayload(
      await _api.postDto(ApiPaths.adminCyclesAutobuild, {
        'roles': roles,
        'threshold': threshold,
        'thresholdRole': thresholdRole,
      }),
    ),
  );
  Future<void> copyCycle(String id) async {
    await _api.postDto(ApiPaths.adminCycleCopy(id), const {});
  }

  Future<List<CycleOwnerWorkloadDto>> ownerWorkload() async => [
    for (final row in (await _api.getDto(
      ApiPaths.trackingWorkload(null),
    )).list('holders'))
      CycleOwnerWorkloadDto.fromPayload(SettingsPayload(row)),
  ];
  Future<List<CycleHealthDto>> cycleHealth() async =>
      CycleHealthDto.listFromPayload(
        SettingsPayload(await _api.getDto(ApiPaths.cycleHealth)),
      );
  Future<List<CycleVersionDto>> cycleVersions(String cycleId) async =>
      CycleVersionDto.listFromPayload(
        SettingsPayload(
          await _api.getDto(ApiPaths.adminCycleVersions(cycleId)),
        ),
      );
  Future<void> publishCycle(String cycleId) async {
    await _api.postDto(ApiPaths.adminCyclePublish(cycleId), const {});
  }

  Future<void> rollbackCycle(String cycleId, int version) async {
    await _api.postDto(ApiPaths.adminCycleRollback(cycleId, version), const {});
  }
}
