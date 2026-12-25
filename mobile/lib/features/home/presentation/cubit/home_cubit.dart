import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

class HomeCubit extends ResourceCubit<HomeSummary> {
  HomeCubit(
    HomeRepository repo, {
    required this.approver,
    required this.dashboards,
  }) : _repo = repo,
       super(() => repo.summary(approver: approver, dashboards: dashboards));
  final HomeRepository _repo;
  final bool approver, dashboards;

  String? get activeSite => _repo.activeSite;
  set activeSite(String? siteId) => _repo.activeSite = siteId;
}
