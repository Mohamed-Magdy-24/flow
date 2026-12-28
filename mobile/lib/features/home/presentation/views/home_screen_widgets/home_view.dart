import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/features/home/presentation/cubit/home_cubit.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_body.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

class HomeView extends StatelessWidget {
  const HomeView({
    super.key,
    required this.me,
    required this.approver,
    required this.onOpenDoc,
    required this.onGo,
    this.sites = const [],
    this.onSite,
    this.now,
  });
  final HomeAccountDto? me;
  final bool approver;
  final void Function(String id) onOpenDoc;
  final void Function(String target) onGo;
  final List<SiteDto> sites;
  final VoidCallback? onSite;

  /// Clock for the greeting; tests inject a fixed time. Defaults to the real clock.
  final DateTime Function()? now;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => HomeCubit(
      context.read<HomeRepository>(),
      approver: approver,
      dashboards: me?.dashboards ?? false,
    ),
    child: HomeBody(
      me: me,
      approver: approver,
      sites: sites,
      onSite: onSite,
      onOpenDoc: onOpenDoc,
      onGo: onGo,
      now: now,
    ),
  );
}
