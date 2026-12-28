import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/insight_top_bar.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/productivity/reports_cubit.dart';
import 'package:flow_mobile/features/productivity/reports_dtos.dart';
import 'package:flow_mobile/features/productivity/reports_screen_widgets/report_downloads_card.dart';
import 'package:flow_mobile/features/productivity/reports_screen_widgets/setup_checklist_card.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

/// Reports and tools, mirroring the web page: the setup checklist and
/// the report downloads (papers by department, by person, audit-log
/// export; CSV/XLSX/PDF). Paper-from-email, WhatsApp and demo data —
/// the web page's other cards — keep their own phone screens in the
/// drawer. Ungated like the web route; downloads are server-gated.
class ReportsScreen extends StatelessWidget {
  const ReportsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => ReportsCubit(
      context.read<ProductivityRepository>(),
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const ReportsView(),
  );
}

/// The page body: title, checklist, downloads — or loading / failure
/// with retry, never a blank or endlessly spinning page.
class ReportsView extends StatelessWidget {
  const ReportsView({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: const InsightTopBar(),
      body: BlocSelector<ReportsCubit, ReportsState, ReportsState>(
        selector: (state) => state,
        builder: (context, state) {
          if (state.loading) return const FlowLoadingView(size: 64);
          if (state.failure != null) {
            return Padding(
              padding: const EdgeInsets.all(Tk.s4),
              child: FlowFailed(
                message: state.failure!.sentence(t),
                onRetry: () => context.read<ReportsCubit>().load(),
                retryLabel: t('retry'),
              ),
            );
          }
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              Text(
                t('productivity.title'),
                style: flowText(Tk.tLg, w: FontWeight.w600),
              ),
              const SizedBox(height: Tk.s4),
              SetupChecklistCard(
                strings: t,
                checklist: SetupChecklistDto.fromView(state.setup!, t),
                me: state.me,
              ),
              const SizedBox(height: Tk.s4),
              ReportDownloadsCard(strings: t),
            ],
          );
        },
      ),
    );
  }
}
