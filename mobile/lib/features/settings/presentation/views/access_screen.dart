import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/access_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/access_screen_widgets/access_body.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Account access: give each account the document types, factories and department it needs. admin.access only.
class AccessScreen extends StatelessWidget {
  const AccessScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final strings = context.read<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => AccessCubit(context.read<AdminRepository>()),
      child: Scaffold(
        appBar: adminBar(strings, context),
        body: AccessBody(strings: strings),
      ),
    );
  }
}
