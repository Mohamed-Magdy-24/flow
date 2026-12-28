import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/config_transfer_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/config_transfer_screen_widgets/config_export_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/config_transfer_screen_widgets/config_history_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/config_transfer_screen_widgets/config_import_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/config_transfer_screen_widgets/config_report_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Configuration transfer (#34): move this installation's whole
/// configuration to another as one file — export, dry-run check,
/// apply, history — as the web settings screen does. Shown only to
/// the configTransfer grant; the server refuses everyone else.
class ConfigTransferScreen extends StatelessWidget {
  const ConfigTransferScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => ConfigTransferCubit(
      context.read<AdminRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const ConfigTransferView(),
  );
}

/// The screen's body; each card selects its own slice of the state.
class ConfigTransferView extends StatelessWidget {
  const ConfigTransferView({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: adminBar(t, context),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
        children: [
          adminPageTitle(
            t,
            t('configTransfer.title'),
            t('configTransfer.subtitle'),
          ),
          const SizedBox(height: Tk.s4),
          const ConfigExportCard(),
          const SizedBox(height: Tk.s3),
          const ConfigImportCard(),
          const SizedBox(height: Tk.s3),
          const ConfigReportCard(),
          const SizedBox(height: Tk.s3),
          const ConfigHistoryCard(),
        ],
      ),
    );
  }
}
