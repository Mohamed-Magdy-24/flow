import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_summary_dto.dart';

/// The cycles list (#34): every approval cycle through the same
/// `GET /admin/cycles` the web list reads, in the server's order.
/// Payloads become summary DTOs here; the cards only render them.
class CyclesListCubit extends ResourceCubit<List<CycleSummaryDto>> {
  CyclesListCubit(AdminRepository repo)
    : super(
        () async => [
          for (final cycle in await repo.cycles())
            CycleSummaryDto.fromCanvas(cycle),
        ],
      );
}
