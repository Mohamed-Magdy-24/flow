import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/doc_types_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_types_screen_widgets/doc_types_body.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Document types and their approval cycles. The list opens the same full
/// editor the web has.
class DocTypesScreen extends StatelessWidget {
  const DocTypesScreen({super.key});

  Future<void> _openEditor(BuildContext context, {String? id}) async {
    final saved = await Navigator.of(context)
        .push<bool>(flowRoute<bool>((_) => DocTypeEditorScreen(typeId: id)));
    if (saved == true && context.mounted) {
      context.goNamed(FlowRoute.documentTypes.name);
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => DocTypesCubit(context.read<AdminRepository>()),
      child: Scaffold(
        appBar: adminBar(strings, context),
        body: DocTypesBody(
          strings: strings,
          onOpenEditor: (id) => _openEditor(context, id: id),
        ),
      ),
    );
  }
}
