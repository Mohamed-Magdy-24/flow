import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// Document types list: loads once per screen; a fresh screen reloads.
class DocTypesCubit extends ResourceCubit<List<PayloadDto>> {
  DocTypesCubit(AdminRepository repo) : super(repo.documentTypes);
}
