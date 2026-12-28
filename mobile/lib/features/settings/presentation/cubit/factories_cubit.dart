import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/location_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';

/// Factories list: loads the sites, reloads after a create or edit.
class FactoriesCubit extends ResourceCubit<List<SiteDto>> {
  FactoriesCubit(AdminRepository repo) : _repo = repo, super(repo.sites);
  final AdminRepository _repo;

  Future<void> createSite(LocationDraftDto site) => _repo.createSite(site);

  Future<void> updateSite(String id, LocationDraftDto site) =>
      _repo.updateSite(id, site);
}
