import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/factories_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';

/// Locations: create and edit them, activate and deactivate. manageSites
/// only. The class keeps its historical name (routes, keys and the API
/// still say site/factory internally); everything a person reads says
/// Location — see renameToLocations.
class FactoriesScreen extends StatelessWidget {
  const FactoriesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => FactoriesCubit(context.read<AdminRepository>()),
      child: Scaffold(
        appBar: adminBar(t, context),
        body: BlocBuilder<FactoriesCubit, ResourceState<List<JsonMap>>>(
          builder: (context, state) {
            final items = state is ResourceLoaded<List<JsonMap>> ? state.data : const <JsonMap>[];
            return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
              adminPageTitle(t, t('settings.factoriesTitle'), t('settings.factoriesSubtitle')),
              const SizedBox(height: Tk.s4),
              Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(
                onPressed: () async {
                  final cubit = context.read<FactoriesCubit>();
                  final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Palette.surface, builder: (_) => _FactorySheet(cubit: cubit));
                  if (ok == true) cubit.reload();
                },
                child: Text(t('settings.newFactory')),
              )),
              const SizedBox(height: Tk.s4),
              if (state is ResourceLoading<List<JsonMap>>) const FlowCard(child: Center(child: FlowLoading(size: 64)))
              else if (state is ResourceFailed<List<JsonMap>>) FlowFailed(message: failureText(t, state.failure), onRetry: () => context.read<FactoriesCubit>().reload(), retryLabel: t('retry')),
              for (final si in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: FlowCard(
                    onTap: () async {
                      final cubit = context.read<FactoriesCubit>();
                      final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Palette.surface, builder: (_) => _FactorySheet(site: si, cubit: cubit));
                      if (ok == true) cubit.reload();
                    },
                    child: Row(children: [
                      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('${si['code']} · ${t.isAr ? si['nameAr'] : si['nameEn']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
                        if ('${si['address'] ?? ''}'.isNotEmpty) Text('${si['address']}', style: flowText(Tk.tXs, color: Palette.muted)),
                      ])),
                      FlowBadge(si['active'] == false ? t('inactive') : t('active'), tone: si['active'] == false ? Tone.neutral : Tone.success),
                    ]),
                  ),
                ),
            ]);
          },
        ),
      ),
    );
  }
}

/// The Locations name for new call sites; same screen.
typedef LocationsScreen = FactoriesScreen;

class _FactorySheet extends StatefulWidget {
  const _FactorySheet({this.site, required this.cubit});
  final Map<String, dynamic>? site;
  final FactoriesCubit cubit;
  @override
  State<_FactorySheet> createState() => _FactorySheetState();
}

class _FactorySheetState extends State<_FactorySheet> {
  late final _code = TextEditingController(text: '${widget.site?['code'] ?? ''}');
  late final _en = TextEditingController(text: '${widget.site?['nameEn'] ?? ''}');
  late final _ar = TextEditingController(text: '${widget.site?['nameAr'] ?? ''}');
  late final _address = TextEditingController(text: '${widget.site?['address'] ?? ''}');
  late bool _active = widget.site?['active'] != false;
  bool _busy = false;
  Strings get t => context.read<LocaleCubit>().state;

  bool get _valid => (widget.site != null || RegExp(r'^[A-Z0-9]{1,8}$').hasMatch(_code.text.trim())) && _en.text.trim().isNotEmpty && _ar.text.trim().isNotEmpty;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(widget.site == null ? t('settings.newFactory') : '${widget.site!['code']}', style: flowText(Tk.tLg, w: FontWeight.w600)),
            const SizedBox(height: Tk.s3),
            if (widget.site == null) ...[
              FlowField(label: t('common.code'), controller: _code, hint: t('settings.codeHint'), onChanged: (_) => setState(() {})),
              const SizedBox(height: Tk.s3),
            ],
            FlowField(label: t('settings.nameEn'), controller: _en, onChanged: (_) => setState(() {})),
            const SizedBox(height: Tk.s3),
            FlowField(label: t('settings.nameAr'), controller: _ar, rtlAware: true, onChanged: (_) => setState(() {})),
            const SizedBox(height: Tk.s3),
            FlowField(label: t('address'), controller: _address, rtlAware: true),
            if (widget.site != null) SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(t('active'), style: flowText(Tk.tSm)), value: _active, onChanged: (v) => setState(() => _active = v)),
            const SizedBox(height: Tk.s3),
            Wrap(alignment: WrapAlignment.spaceBetween, spacing: Tk.s2, runSpacing: Tk.s2, children: [
              TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
              FilledButton(
                onPressed: !_valid || _busy ? null : () async {
                  setState(() => _busy = true);
                  try {
                    if (widget.site == null) {
                      await widget.cubit.createSite({'code': _code.text.trim(), 'nameEn': _en.text.trim(), 'nameAr': _ar.text.trim(), if (_address.text.trim().isNotEmpty) 'address': _address.text.trim()});
                    } else {
                      await widget.cubit.updateSite('${widget.site!['id']}', {'nameEn': _en.text.trim(), 'nameAr': _ar.text.trim(), 'address': _address.text.trim(), 'active': _active});
                    }
// ignore: use_build_context_synchronously
                    if (!mounted) return; gToast(context, t('settings.saved')); Navigator.of(context).pop(true);
                  } catch (e) {
// ignore: use_build_context_synchronously
                    if (!mounted) return; setState(() => _busy = false); gToast(context, failureText(t, e));
                  }
                },
                child: Text(t('save')),
              ),
            ]),
          ]),
        ),
      );
}
