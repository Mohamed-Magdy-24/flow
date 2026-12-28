import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/capabilities_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capabilities_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen_widgets/capabilities_page.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Wires the capabilities cubit to the page: state becomes a
/// [CapabilitiesViewDto] here, and save / read-only report back as toasts.
class CapabilitiesBody extends StatelessWidget {
  const CapabilitiesBody({
    super.key,
    required this.strings,
    required this.user,
  });

  final Strings strings;
  final SettingsUserDto user;

  Future<void> _save(BuildContext context, CapabilitiesCubit cubit) async {
    try {
      final pending = await cubit.save();
      if (!context.mounted) return;
      gToast(
        context,
        strings(
          pending == null ? 'settings.saved' : 'pendingChanges.submitted',
        ),
      );
      FlowPop.safePop<Object?>(context, true);
    } catch (e) {
      if (context.mounted) gToast(context, failureText(strings, e));
    }
  }

  Future<void> _readOnly(BuildContext context, bool on) async {
    try {
      final pending = await context.read<CapabilitiesCubit>().setReadOnly(on);
      if (context.mounted) {
        gToast(
          context,
          strings(
            pending == null ? 'settings.saved' : 'pendingChanges.submitted',
          ),
        );
      }
    } catch (e) {
      if (context.mounted) gToast(context, failureText(strings, e));
    }
  }

  @override
  Widget build(BuildContext context) =>
      BlocSelector<CapabilitiesCubit, CapabilitiesState, CapabilitiesState>(
        selector: (state) => state,
        builder: (context, state) {
          final cubit = context.read<CapabilitiesCubit>();
          return Scaffold(
            appBar: adminBar(strings, context),
            body: state.loading
                ? Center(
                    child: state.error == null
                        ? const FlowLoading(size: 64)
                        : Text(
                            failureText(strings, state.error!),
                            style: flowText(Tk.tSm, color: Palette.muted),
                          ),
                  )
                : CapabilitiesPage(
                    strings: strings,
                    user: user,
                    state: state,
                    dto: CapabilitiesViewDto.fromState(
                      state,
                      roleCodes: cubit.roleCodes,
                      strings: strings,
                      specificKey: CapabilitiesCubit.specific,
                      globalScope: CapabilitiesCubit.global,
                    ),
                    onScope: cubit.setScope,
                    onDuration: cubit.setDur,
                    onChoose: (key, value) => cubit.setValue(key, value.wire),
                    onDepartment: cubit.setDept,
                    onReadOnly: (on) => _readOnly(context, on),
                    onSave: () => _save(context, cubit),
                  ),
          );
        },
      );
}
