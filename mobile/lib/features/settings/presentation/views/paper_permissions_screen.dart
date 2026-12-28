import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/paper_permissions_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/paper_permissions_screen_widgets/paper_editor_sheet.dart';
import 'package:flow_mobile/features/settings/presentation/views/paper_permissions_screen_widgets/paper_person_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Paper permissions (#34): who may create, send, receive and print a
/// paper, location by location — the web settings screen on the
/// phone, through its endpoints. Shown only to the manageAccess
/// grant; the server refuses everyone else.
class PaperPermissionsScreen extends StatelessWidget {
  const PaperPermissionsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => PaperPermissionsCubit(
      context.read<AdminRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const PaperPermissionsView(),
  );
}

/// What the list prints, picked out of the resource state.
class PaperPermissionsViewDto {
  const PaperPermissionsViewDto({
    required this.loading,
    required this.failureLabel,
    required this.overview,
    required this.rows,
  });

  factory PaperPermissionsViewDto.fromState(
    ResourceState<PaperPermissionsOverviewDto> state,
    Strings strings,
  ) {
    final overview = state is ResourceLoaded<PaperPermissionsOverviewDto>
        ? state.data
        : null;
    return PaperPermissionsViewDto(
      loading: state is ResourceLoading<PaperPermissionsOverviewDto>,
      failureLabel: state is ResourceFailed<PaperPermissionsOverviewDto>
          ? failureText(strings, state.failure)
          : null,
      overview: overview,
      rows: overview == null
          ? const []
          : [
              for (final person in overview.users)
                PaperPersonRowDto.fromPerson(person, overview, strings),
            ],
    );
  }

  final bool loading;
  final String? failureLabel;
  final PaperPermissionsOverviewDto? overview;
  final List<PaperPersonRowDto> rows;

  bool get showEmpty => overview != null && rows.isEmpty;
}

/// The list body; the editor opens as a sheet over it.
class PaperPermissionsView extends StatelessWidget {
  const PaperPermissionsView({super.key});

  Future<void> _edit(
    BuildContext context,
    PaperPersonRowDto row,
    PaperPermissionsOverviewDto overview,
  ) async {
    final cubit = context.read<PaperPermissionsCubit>();
    await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => PaperEditorSheet(
        person: row.person,
        overview: overview,
        cubit: cubit,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: adminBar(t, context),
      body:
          BlocSelector<
            PaperPermissionsCubit,
            ResourceState<PaperPermissionsOverviewDto>,
            PaperPermissionsViewDto
          >(
            selector: (state) => PaperPermissionsViewDto.fromState(state, t),
            builder: (context, dto) => ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                adminPageTitle(t, t('paper.title'), t('paper.subtitle')),
                const SizedBox(height: Tk.s4),
                if (dto.loading) FlowLoadingView(size: 64, inCard: true),
                if (dto.failureLabel case final message?)
                  FlowFailed(
                    message: message,
                    onRetry: () =>
                        context.read<PaperPermissionsCubit>().reload(),
                    retryLabel: t('retry'),
                  ),
                if (dto.showEmpty) FlowEmpty(t('paper.noUsers')),
                for (final row in dto.rows)
                  PaperPersonCard(
                    row: row,
                    onEdit: () => _edit(context, row, dto.overview!),
                  ),
              ],
            ),
          ),
    );
  }
}
