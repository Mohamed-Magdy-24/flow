import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';

/// Document types list: loads once per screen; a fresh screen reloads.
/// Payloads become summary DTOs here; the cards only render them.
class DocTypesCubit extends ResourceCubit<List<DocTypeSummaryDto>> {
  DocTypesCubit(AdminRepository repo)
    : super(
        () async => [
          for (final type in await repo.documentTypes())
            DocTypeSummaryDto.fromDefinition(type),
        ],
      );
}
