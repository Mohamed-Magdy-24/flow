import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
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
                GlobalSearchBox(
                  strings: strings,
                  onQueryChanged: context.read<GlobalSearchCubit>().queryChanged,
                ),
                GlobalSearchStatusCards(
                  strings: strings,
                  state: state,
                  onRetry: context.read<GlobalSearchCubit>().retry,
                ),
                for (final hit in state.hits) GlobalSearchHitCard(hit: hit),
              ],
            ),
          ),
    );
  }
}

/// The faces under the search box: loading, failed with its retry, and the
/// empty result for a search that found nothing.
class GlobalSearchStatusCards extends StatelessWidget {
  const GlobalSearchStatusCards({
    super.key,
    required this.strings,
    required this.state,
    required this.onRetry,
  });

  final Strings strings;
  final GlobalSearchState state;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    if (state.loading) return const FlowLoadingView(size: 48, inCard: true);
    if (state.failed) {
      return FlowCard(
        child: Row(
          children: [
            Expanded(
              child: Text(
                strings('failed'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
            TextButton(
              onPressed: onRetry,
              child: Text(strings('retry')),
            ),
          ],
        ),
      );
    }
    if (state.searched && state.hits.isEmpty) {
      return FlowCard(
        child: Text(
          strings('globalSearchEmpty'),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      );
    }
    return const SizedBox.shrink();
  }
}

/// The page title and the search box under it.
class GlobalSearchBox extends StatelessWidget {
  const GlobalSearchBox({
    super.key,
    required this.strings,
    required this.onQueryChanged,
  });

  final Strings strings;
  final ValueChanged<String> onQueryChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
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
        onChanged: onQueryChanged,
      ),
      const SizedBox(height: Tk.s4),
    ],
  );
}
