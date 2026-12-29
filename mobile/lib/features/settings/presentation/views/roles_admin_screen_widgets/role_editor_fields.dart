import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/roles_admin_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/role_draft_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/roles_admin_dto.dart';

/// Code and names. The code is typed once, at creation, and never
/// changes after; an existing role shows it read-only.
class RoleIdentityFields extends StatelessWidget {
  const RoleIdentityFields({
    super.key,
    required this.strings,
    required this.draft,
  });

  final Strings strings;
  final RoleDraftDto draft;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<RoleDraftCubit>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (draft.isNew)
          FlowField(
            label: t('common.code'),
            hint: t('rolesAdmin.codeHint'),
            required: true,
            initialValue: draft.code,
            onChanged: (value) => cubit.update((d) => d.copyWith(code: value)),
          )
        else
          Text(
            draft.code,
            textDirection: TextDirection.ltr,
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
        const SizedBox(height: Tk.s3),
        FlowField(
          label: t('settings.nameEn'),
          required: true,
          initialValue: draft.nameEn,
          rtlAware: true,
          onChanged: (value) => cubit.update((d) => d.copyWith(nameEn: value)),
        ),
        const SizedBox(height: Tk.s3),
        FlowField(
          label: t('settings.nameAr'),
          required: true,
          initialValue: draft.nameAr,
          rtlAware: true,
          onChanged: (value) => cubit.update((d) => d.copyWith(nameAr: value)),
        ),
      ],
    );
  }
}

/// The flags, the claim scope, and — for a custom role — whether it
/// is active. A system role cannot be deactivated, so it gets no
/// switch, exactly as on the web form.
class RoleFlagFields extends StatelessWidget {
  const RoleFlagFields({super.key, required this.strings, required this.draft});

  final Strings strings;
  final RoleDraftDto draft;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<RoleDraftCubit>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CardTitle(t('rolesAdmin.flags')),
        for (final flag in RoleFlag.values)
          CheckboxListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: Text(t(flag.labelKey), style: flowText(Tk.tSm)),
            subtitle: Text(
              t(flag.hintKey),
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
            value: draft.flags.contains(flag),
            onChanged: (value) =>
                cubit.update((d) => d.toggleFlag(flag, value == true)),
          ),
        if (!draft.isNew && !draft.isSystem)
          CheckboxListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: Text(t('common.active'), style: flowText(Tk.tSm)),
            subtitle: Text(
              t('rolesAdmin.activeHint'),
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
            value: draft.active,
            onChanged: (value) =>
                cubit.update((d) => d.copyWith(active: value == true)),
          ),
        const SizedBox(height: Tk.s2),
        Text(
          t('rolesAdmin.claimScope'),
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
        DropdownButton<ClaimScope>(
          isExpanded: true,
          value: draft.claimScope,
          items: [
            for (final scope in ClaimScope.values)
              DropdownMenuItem(value: scope, child: Text(t(scope.labelKey))),
          ],
          onChanged: (scope) {
            if (scope != null) {
              cubit.update((d) => d.copyWith(claimScope: scope));
            }
          },
        ),
      ],
    );
  }
}

/// The default capability bundle, grouped by area as the catalogue
/// groups it; ticking is the whole edit.
class RoleBundleFields extends StatelessWidget {
  const RoleBundleFields({
    super.key,
    required this.strings,
    required this.draft,
    required this.groups,
  });

  final Strings strings;
  final RoleDraftDto draft;
  final List<CapabilityGroupDto> groups;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<RoleDraftCubit>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CardTitle(t('rolesAdmin.bundle')),
        Text(
          t('rolesAdmin.bundleHint'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        for (final group in groups) ...[
          const SizedBox(height: Tk.s3),
          Text(
            t(group.labelKey),
            style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.muted),
          ),
          for (final capability in group.items)
            CheckboxListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: Text(t(capability.nameKey), style: flowText(Tk.tSm)),
              value: draft.capabilities.contains(capability.key),
              onChanged: (value) => cubit.update(
                (d) => d.toggleCapability(capability.key, value == true),
              ),
            ),
        ],
      ],
    );
  }
}
