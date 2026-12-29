import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/factories_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/location_dto.dart';

/// The create/edit location sheet. The code is only asked for a new
/// location; an existing one keeps its code and gains the active switch.
class FactorySheet extends StatefulWidget {
  const FactorySheet({super.key, this.site, required this.cubit});

  final LocationDto? site;
  final FactoriesCubit cubit;

  @override
  State<FactorySheet> createState() => _FactorySheetState();
}

class _FactorySheetState extends State<FactorySheet> {
  late final _code = TextEditingController(text: widget.site?.codeText ?? '');
  late final _en = TextEditingController(text: widget.site?.nameEnText ?? '');
  late final _ar = TextEditingController(text: widget.site?.nameArText ?? '');
  late final _address = TextEditingController(
    text: widget.site?.addressText ?? '',
  );
  late bool _active = widget.site?.active ?? true;
  bool _busy = false;

  Strings get _strings => context.read<LocaleCubit>().state;

  LocationDraftDto get _draft => LocationDraftDto(
    code: _code.text,
    nameEn: _en.text,
    nameAr: _ar.text,
    address: _address.text,
    active: _active,
    isNew: widget.site == null,
  );

  Future<void> _save() async {
    final strings = _strings;
    setState(() => _busy = true);
    try {
      if (widget.site == null) {
        await widget.cubit.createSite(_draft);
      } else {
        await widget.cubit.updateSite('${widget.site!.id}', _draft);
      }
      if (!mounted) return;
      gToast(context, strings('settings.saved'));
      FlowPop.safePop<Object?>(context, true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      gToast(context, failureText(strings, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = _strings;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Tk.s4,
        Tk.s4,
        Tk.s4,
        MediaQuery.of(context).viewInsets.bottom + Tk.s4,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              widget.site == null
                  ? strings('settings.newFactory')
                  : widget.site!.codeLabel,
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s3),
            if (widget.site == null) ...[
              FlowField(
                label: strings('common.code'),
                controller: _code,
                hint: strings('settings.codeHint'),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: Tk.s3),
            ],
            FlowField(
              label: strings('settings.nameEn'),
              controller: _en,
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: Tk.s3),
            FlowField(
              label: strings('settings.nameAr'),
              controller: _ar,
              rtlAware: true,
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: Tk.s3),
            FlowField(
              label: strings('address'),
              controller: _address,
              rtlAware: true,
            ),
            if (widget.site != null)
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(strings('active'), style: flowText(Tk.tSm)),
                value: _active,
                onChanged: (v) => setState(() => _active = v),
              ),
            const SizedBox(height: Tk.s3),
            FactorySheetActions(
              strings: strings,
              canSave: _draft.valid && !_busy,
              onCancel: () => FlowPop.safePop<Object?>(context, false),
              onSave: _save,
            ),
          ],
        ),
      ),
    );
  }
}

/// The cancel and save row at the bottom of the factory sheet.
class FactorySheetActions extends StatelessWidget {
  const FactorySheetActions({
    super.key,
    required this.strings,
    required this.canSave,
    required this.onCancel,
    required this.onSave,
  });

  final Strings strings;
  final bool canSave;
  final VoidCallback onCancel;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.spaceBetween,
    spacing: Tk.s2,
    runSpacing: Tk.s2,
    children: [
      TextButton(onPressed: onCancel, child: Text(strings('cancel'))),
      FilledButton(
        onPressed: canSave ? onSave : null,
        child: Text(strings('save')),
      ),
    ],
  );
}
