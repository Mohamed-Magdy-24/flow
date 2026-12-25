import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/settings/presentation/cubit/doc_types_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';

/// Document types and their approval cycles. The list opens the same full editor the web has.
class DocTypesScreen extends StatelessWidget {
  const DocTypesScreen({super.key});

  Future<void> _openEditor(BuildContext context, {String? id}) async {
    final ok = await Navigator.of(context)
        .push<bool>(flowRoute((_) => DocTypeEditorScreen(typeId: id)));
    if (ok == true && context.mounted) {
      Navigator.of(context).pushReplacement(flowRoute((_) => DocTypesScreen()));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => DocTypesCubit(context.read<AdminRepository>()),
      child: Scaffold(
        appBar: adminBar(t, context),
        body: BlocBuilder<DocTypesCubit, ResourceState<List<JsonMap>>>(
          builder: (context, state) {
            final items = state is ResourceLoaded<List<JsonMap>>
                ? state.data
                : const <JsonMap>[];
            return ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                adminPageTitle(t, t('docadmin.title'), t('docadmin.subtitle')),
                const SizedBox(height: Tk.s4),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: Tk.s4),
                    child: FilledButton(
                      onPressed: () => _openEditor(context),
                      child: Text(t('docadmin.new')),
                    ),
                  ),
                ),
                if (state is ResourceLoading<List<JsonMap>>)
                  const FlowCard(child: Center(child: FlowLoading(size: 64)))
                else if (state is ResourceFailed<List<JsonMap>>)
                  FlowFailed(
                    message: failureText(t, state.failure),
                    onRetry: () => context.read<DocTypesCubit>().reload(),
                    retryLabel: t('retry'),
                  ),
                for (final d in items)
                  Padding(
                    padding: const EdgeInsets.only(bottom: Tk.s3),
                    child: FlowCard(
                      onTap: () => _openEditor(context, id: '${d['id']}'),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  '${d['code']} · ${t.isAr ? d['nameAr'] : d['nameEn']}',
                                  style: flowText(Tk.tMd, w: FontWeight.w600),
                                ),
                              ),
                              FlowBadge(
                                d['enabled'] == false
                                    ? t('docadmin.disabled')
                                    : t('docadmin.enabled'),
                                tone: d['enabled'] == false
                                    ? Tone.neutral
                                    : Tone.success,
                              ),
                            ],
                          ),
                          const SizedBox(height: Tk.s1),
                          Text(
                            [
                              if (d['steps'] case final List steps)
                                '${t('docadmin.steps')}: ${steps.length}',
                              if ((d['formSchema'] as Map?)?['fields']
                                  case final List fields)
                                '${t('docadmin.fields')}: ${fields.length}',
                              if (d['inFlight'] case final num count
                                  when count > 0)
                                '${t('docadmin.inFlight')}: $count',
                            ].join(' · '),
                            style: flowText(Tk.tXs, color: Palette.muted),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }
}
