import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/rules/domain/repositories/rules_repository.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rules_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/views/rules_body.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/access_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/access_screen_widgets/access_body.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Account access: the accounts and what each may reach, and, under them, the rules that decide every
/// check in Flow — the rule editor and the why panel his 34.1 moved here from the rules page.
///
/// A person opens this screen with either capability: the approval roles hold the rules one without
/// account access, and the screen shows them the rules alone rather than a list they cannot load.
class AccessScreen extends StatelessWidget {
  const AccessScreen({
    super.key,
    this.canAccess = true,
    this.canRules = true,
    this.canWriteRules = false,
    this.grantStepId,
  });

  /// Whether the account list is this person's to see (admin.access).
  final bool canAccess;

  /// Whether the rules are (access.rules.view or .manage).
  final bool canRules;

  final bool canWriteRules;

  /// The running stage whose grant the builder opens prefilled for, when the cycle board sent them.
  final String? grantStepId;

  @override
  Widget build(BuildContext context) {
    final strings = context.read<LocaleCubit>().state;
    return MultiBlocProvider(
      providers: [
        BlocProvider(
          create: (context) => AccessCubit(context.read<AdminRepository>()),
        ),
        if (canRules)
          BlocProvider(
            create: (context) => RulesCubit(
              context.read<RulesRepository>(),
              context.read<NoticeCubit>(),
              canWrite: canWriteRules,
              grantStepId: grantStepId,
            ),
          ),
      ],
      child: Scaffold(
        appBar: adminBar(strings, context),
        body: AccessBody(
          strings: strings,
          showAccess: canAccess,
          rules: canRules ? RulesBody(strings: strings) : null,
        ),
      ),
    );
  }
}
