import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/guide_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen_widgets/guide_body.dart';

/// Settings → Guide: everything the logged-in account's roles can do,
/// A–Z, each configurable topic with a button to its screen. A newly
/// granted role or capability is named at the top, and the role tutorial
/// below it walks the person through their powers step by step.
class GuideScreen extends StatelessWidget {
  const GuideScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => GuideCubit(
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const GuideBody(),
  );
}
