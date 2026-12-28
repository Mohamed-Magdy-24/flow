import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/di/service_locator.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/global_search_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/views/global_search_hit_card.dart';

/// Global instant search (#28): one box over number, summary, amount, person
/// and attachment, debounced 300ms in [GlobalSearchCubit]. The server scopes
/// results to papers this account may open, so nothing here can name a paper
/// it would refuse.
class GlobalSearchScreen extends StatelessWidget {
  const GlobalSearchScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => GlobalSearchCubit(
        getIt<ShellRepository>(),
        context.read<LocaleCubit>(),
      ),
      child: const GlobalSearchView(),
    );
  }
}

/// The search box and its results; the cubit owns the query state.
class GlobalSearchView extends StatelessWidget {
  const GlobalSearchView({super.key});

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: strings.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: strings('back'),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        actions: [
          LangPill(
            label: strings('language'),
            onPressed: context.read<LocaleCubit>().toggle,
          ),
        ],
      ),
      body:
          BlocSelector<GlobalSearchCubit, GlobalSearchState, GlobalSearchState>(
            selector: (state) => state,
            builder: (context, state) => ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                Text(
                  strings('globalSearchTitle'),
                  style: flowText(
                    Tk.tDisplay,
                    w: FontWeight.w600,
                    height: 1.15,
                    letter: -0.68,
                  ),
                ),
                const SizedBox(height: Tk.s4),
                TextField(
                  autofocus: true,
                  textInputAction: TextInputAction.search,
                  decoration: InputDecoration(
                    hintText: strings('globalSearchHint'),
                    prefixIcon: const Icon(LucideIcons.search),
                  ),
                  onChanged: context.read<GlobalSearchCubit>().queryChanged,
                ),
                const SizedBox(height: Tk.s4),
                if (state.loading)
                  const FlowLoadingView(size: 48, inCard: true),
                if (!state.loading && state.failed)
                  FlowCard(
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            strings('failed'),
                            style: flowText(Tk.tSm, color: Palette.muted),
                          ),
                        ),
                        TextButton(
                          onPressed: context.read<GlobalSearchCubit>().retry,
                          child: Text(strings('retry')),
                        ),
                      ],
                    ),
                  ),
                if (!state.loading &&
                    !state.failed &&
                    state.searched &&
                    state.hits.isEmpty)
                  FlowCard(
                    child: Text(
                      strings('globalSearchEmpty'),
                      style: flowText(Tk.tSm, color: Palette.muted),
                    ),
                  ),
                for (final hit in state.hits) GlobalSearchHitCard(hit: hit),
              ],
            ),
          ),
    );
  }
}
