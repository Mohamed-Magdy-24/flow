import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_board_body.dart';

/// The type's cycle, read and edited on a phone.
///
/// The web draws it as a board that is dragged and wired with a mouse; a
/// thumb cannot honestly do that, so the phone holds the same definition
/// as a list instead: every stage in order, what it decides, whether it
/// needs a signature, where a return goes, and each branch with its
/// condition and the stage each side leads to. A card's editor changes
/// its holder, action, quorum, raised papers, stage permissions and
/// branch targets, and Save writes the whole definition through the
/// same cycle endpoint the web board uses. Cycle version history,
/// publish and rollback are here too, with the web canvas extras:
/// templates, live validation marking the offending card, the test
/// route, undo/redo, tidy, copy and node comments. Only dragging
/// cards around the drawing stays on the web.
class CycleBoardScreen extends StatelessWidget {
  const CycleBoardScreen({
    super.key,
    required this.typeCode,
    required this.title,
  });

  final String typeCode;
  final String title;

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => CycleBoardCubit(
        context.read<AdminRepository>(),
        context.read<ProfileRepository>(),
        context.read<CollaborationRepository>(),
        context.read<NoticeCubit>(),
        typeCode: typeCode,
      ),
      child: Scaffold(
        appBar: FlowTopBar(
          leading: RoundIconButton(
            icon: strings.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
            tooltip: strings('back'),
            onPressed: () => Navigator.of(context).maybePop(),
          ),
          actions: [
            LangPill(
              label: strings('language'),
              onPressed: context.read<LocaleCubit>().toggle,
            ),
          ],
        ),
        body: CycleBoardBody(strings: strings, title: title),
      ),
    );
  }
}
