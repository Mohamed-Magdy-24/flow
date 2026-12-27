import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/presentation/cubit/home_cubit.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_failed_page.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_page.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Turns the cubit state into a [HomeViewDto] and picks the page for it.
/// All parsing and formatting lives in the DTO; this only wires callbacks.
class HomeBody extends StatelessWidget {
  const HomeBody({
    super.key,
    required this.me,
    required this.approver,
    required this.sites,
    required this.onSite,
    required this.onOpenDoc,
    required this.onGo,
    required this.now,
  });

  final PayloadDto? me;
  final bool approver;
  final List<PayloadDto> sites;
  final VoidCallback? onSite;
  final void Function(String id) onOpenDoc;
  final void Function(String target) onGo;
  final DateTime Function()? now;

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final cubit = context.read<HomeCubit>();
    return BlocSelector<
      HomeCubit,
      ResourceState<HomeSummary>,
      ResourceState<HomeSummary>
    >(
      selector: (state) => state,
      builder: (context, state) {
        final dto = HomeViewDto.fromSummary(
          summary: state is ResourceLoaded<HomeSummary> ? state.data : null,
          me: me,
          sites: sites,
          activeSiteId: cubit.activeSite,
          approver: approver,
          loading: state is ResourceLoading<HomeSummary>,
          strings: strings,
          // The one clock read on home: the injected test clock, or the
          // real one. It is not data, so nothing is invented here.
          now: (now ?? DateTime.now)(),
        );
        // Without this the page printed the greeting and then "0 waiting"
        // over numbers it never got.
        if (state is ResourceFailed<HomeSummary>) {
          return HomeFailedPage(
            dto: dto,
            strings: strings,
            message: state.failure.sentence(strings),
            onRetry: cubit.reload,
          );
        }
        return HomePage(
          dto: dto,
          strings: strings,
          onRefresh: cubit.reload,
          onSiteChanged: (siteId) {
            cubit.activeSite = siteId;
            onSite?.call();
          },
          onOpenDoc: onOpenDoc,
          onGo: onGo,
        );
      },
    );
  }
}
