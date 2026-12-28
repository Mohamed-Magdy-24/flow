import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_page.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The signed-in shell, with its cubit.
class DocumentsScreen extends StatelessWidget {
  const DocumentsScreen({
    super.key,
    this.now,
    this.initialView = ShellView.home,
  });

  /// The desk list to open on, from an addressable desk route.
  final ShellView initialView;

  /// Clock for the home greeting; tests inject a fixed time. Defaults
  /// to the real clock.
  final DateTime Function()? now;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => ShellCubit(
      context.read<ShellRepository>(),
      context.read<ProfileRepository>(),
      initialView: initialView,
    ),
    child: ShellPage(now: now),
  );
}
