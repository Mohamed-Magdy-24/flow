import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// Factories list: loads the sites, reloads after a create or edit.
class FactoriesCubit extends ResourceCubit<List<PayloadDto>> {
  FactoriesCubit(AdminRepository repo) : _repo = repo, super(repo.sites);
  final AdminRepository _repo;

  Future<void> createSite(PayloadDto site) => _repo.createSite(site);

  Future<void> updateSite(String id, PayloadDto site) =>
      _repo.updateSite(id, site);
}
