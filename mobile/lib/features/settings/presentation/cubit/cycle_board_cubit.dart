import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// The cycle that runs one document type, read once when the board opens.
/// Loaded with null when no cycle runs the type yet.
class CycleBoardCubit extends ResourceCubit<CycleBoardDto?> {
  CycleBoardCubit(AdminRepository repo, {required String typeCode})
    : super(
        () async =>
            CycleBoardDto.fromCycles(await repo.cycles(), typeCode: typeCode),
      );
}
