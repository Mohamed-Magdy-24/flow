import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/navision_modules_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_record_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_modules_screen_widgets/navision_modules_body.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The Navision modules mirror: published record sets this person may
/// open through their own NAV sign-in, read live and written straight
/// back. Only permitted modules appear; NAV decides what the signed-in
/// NAV user may change. No NAV push exists, so the cubit re-reads
/// every few seconds, foreground only and never overlapping itself.
class NavisionModulesScreen extends StatefulWidget {
  const NavisionModulesScreen({super.key});

  @override
  State<NavisionModulesScreen> createState() => _NavisionModulesScreenState();
}

class _NavisionModulesScreenState extends State<NavisionModulesScreen> {
  final _query = TextEditingController();

  @override
  void dispose() {
    _query.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => NavisionModulesCubit(
      context.read<ArchiveRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: NavisionModulesScaffold(queryController: _query),
  );
}

/// The modules page under its cubit: top bar, then the body fed by
/// the cubit's state.
class NavisionModulesScaffold extends StatelessWidget {
  const NavisionModulesScaffold({super.key, required this.queryController});

  final TextEditingController queryController;

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final cubit = context.read<NavisionModulesCubit>();
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: strings.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: strings('back'),
          onPressed: () => FlowPop.safePop<Object?>(context),
        ),
      ),
      body:
          BlocSelector<
            NavisionModulesCubit,
            NavisionModulesState,
            NavisionModulesState
          >(
            selector: (state) => state,
            builder: (context, state) => NavisionModulesBody(
              strings: strings,
              modules: state.modules,
              selected: state.selected,
              records: state.records,
              loaded: state.loaded,
              writable: state.writable,
              failure: state.failure,
              onRetry: cubit.retry,
              queryController: queryController,
              onModuleChanged: cubit.select,
              onSearch: () => cubit.search(queryController.text),
              onEdit: (key, fields) => _edit(context, key, fields),
              onWrite: cubit.write,
            ),
          ),
    );
  }

  Future<void> _edit(
    BuildContext context,
    String key,
    NavisionEditFieldsDto fields,
  ) async {
    final cubit = context.read<NavisionModulesCubit>();
    final strings = context.read<LocaleCubit>().state;
    final controllers = [
      for (final entry in fields.entries)
        (name: entry.key, controller: TextEditingController(text: entry.value)),
    ];
    final saved = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => NavisionRecordEditorDialog(
        strings: strings,
        recordKey: key,
        controllers: controllers,
      ),
    );
    if (saved == true) {
      await cubit.write(
        NavisionWriteDto.save(
          key,
          NavisionEditFieldsDto({
            for (final field in controllers) field.name: field.controller.text,
          }),
        ),
      );
    }
    for (final field in controllers) {
      field.controller.dispose();
    }
  }
}
