import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';
import 'package:material_ui/material_ui.dart';

/// Who the filter is shared with: a person, a role or a factory.
class ShareKindPicker extends StatelessWidget {
  const ShareKindPicker({
    super.key,
    required this.strings,
    required this.kind,
    required this.onChanged,
  });

  final Strings strings;
  final ShellShareSubjectKind kind;
  final void Function(ShellShareSubjectKind kind) onChanged;

  @override
  Widget build(BuildContext context) => FlowPicker(
    label: strings('documents.shareFilter'),
    placeholder: strings('documents.shareWithPerson'),
    value: kind.name,
    options: () => [
      for (final option in ShellShareSubjectKind.values)
        FlowPickerOptionDto(
          value: option.name,
          label: strings(option.labelKey),
        ),
    ],
    onChanged: (value) => onChanged(
      ShellShareSubjectKind.values.firstWhere((option) => option.name == value),
    ),
  );
}

/// The person, role or factory the filter is shared with.
class ShareTargetPicker extends StatelessWidget {
  const ShareTargetPicker({
    super.key,
    required this.strings,
    required this.kind,
    required this.target,
    required this.people,
    required this.roles,
    required this.sites,
    required this.onChanged,
  });

  final Strings strings;
  final ShellShareSubjectKind kind;
  final String target;
  final List<ShellPersonDto> people;
  final List<String> roles;
  final List<ShellSiteDto> sites;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return FlowPicker(
      label: t(kind.labelKey),
      placeholder: t('common.choose'),
      value: target.isEmpty ? null : target,
      options: () => switch (kind) {
        ShellShareSubjectKind.user => [
          for (final person in people)
            FlowPickerOptionDto(value: person.id, label: person.fullName),
        ],
        ShellShareSubjectKind.role => [
          for (final role in roles)
            FlowPickerOptionDto(
              value: role,
              label: t('roles.$role') == 'roles.$role'
                  ? role
                  : t('roles.$role'),
            ),
        ],
        ShellShareSubjectKind.site => [
          for (final site in sites)
            FlowPickerOptionDto(value: site.id, label: site.label(t)),
        ],
      },
      onChanged: onChanged,
    );
  }
}

/// Share, or close without sharing.
class ShareFilterActions extends StatelessWidget {
  const ShareFilterActions({
    super.key,
    required this.strings,
    required this.canShare,
    required this.onShare,
  });

  final Strings strings;
  final bool canShare;
  final VoidCallback onShare;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      FilledButton(
        onPressed: canShare ? onShare : null,
        child: Text(strings('documents.shareFilter')),
      ),
      const SizedBox(width: Tk.s3),
      TextButton(
        onPressed: () => Navigator.of(context).pop(),
        child: Text(strings('common.close')),
      ),
    ],
  );
}

/// The shares the filter already has, each with its way back.
class ExistingSharesList extends StatelessWidget {
  const ExistingSharesList({
    super.key,
    required this.strings,
    required this.shares,
    required this.onUnshare,
  });

  final Strings strings;
  final List<ShellFilterShareDto> shares;
  final void Function(String shareId) onUnshare;

  @override
  Widget build(BuildContext context) {
    if (shares.isEmpty) {
      return Text(
        strings('documents.noShares'),
        style: flowText(Tk.tSm, color: Palette.muted),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final share in shares)
          Row(
            children: [
              Expanded(child: Text(share.label, style: flowText(Tk.tSm))),
              TextButton(
                onPressed: () => onUnshare(share.id),
                child: Text(strings('common.delete')),
              ),
            ],
          ),
      ],
    );
  }
}
