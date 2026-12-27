import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/thread_cubit.dart';
import 'package:flow_mobile/features/messages/presentation/dtos/messages_view_dto.dart';
import 'package:flow_mobile/features/messages/presentation/views/messages_screens_widgets/thread_body.dart';

class ThreadView extends StatefulWidget {
  const ThreadView({super.key, required this.peer});
  final String peer;

  @override
  State<ThreadView> createState() => _ThreadViewState();
}

class _ThreadViewState extends State<ThreadView> {
  final _text = TextEditingController();

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (await context.read<ThreadCubit>().send(_text.text)) _text.clear();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return BlocSelector<ThreadCubit, ThreadState, ThreadViewDto>(
      selector: (state) => ThreadViewDto.fromState(state, strings: t),
      builder: (context, dto) => ThreadPage(
        strings: t,
        peer: widget.peer,
        dto: dto,
        controller: _text,
        onSend: _send,
      ),
    );
  }
}

/// The thread scaffold: bar, bubbles, send failure, composer.
class ThreadPage extends StatelessWidget {
  const ThreadPage({
    super.key,
    required this.strings,
    required this.peer,
    required this.dto,
    required this.controller,
    required this.onSend,
  });

  final Strings strings;
  final String peer;
  final ThreadViewDto dto;
  final TextEditingController controller;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) {
    final layout = ThreadLayoutDto.fromWidth(MediaQuery.sizeOf(context).width);
    return Scaffold(
      appBar: ThreadTopBar(strings: strings, peer: peer, layout: layout),
      body: Column(
        children: [
          Expanded(
            child: ThreadBody(strings: strings, dto: dto, layout: layout),
          ),
          if (dto.sendFailureKey != null)
            ThreadSendFailure(strings: strings, errorKey: dto.sendFailureKey!),
          ThreadComposer(
            strings: strings,
            controller: controller,
            onSend: onSend,
          ),
        ],
      ),
    );
  }
}

/// Back arrow and the other person's name.
class ThreadTopBar extends StatelessWidget implements PreferredSizeWidget {
  const ThreadTopBar({
    super.key,
    required this.strings,
    required this.peer,
    required this.layout,
  });

  final Strings strings;
  final String peer;
  final ThreadLayoutDto layout;

  @override
  Size get preferredSize => const Size.fromHeight(60);

  @override
  Widget build(BuildContext context) => FlowTopBar(
    leading: RoundIconButton(
      icon: strings.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
      tooltip: strings('back'),
      onPressed: () => context.safePop<Object?>(),
    ),
    actions: [
      Padding(
        padding: const EdgeInsets.only(left: Tk.s2, right: Tk.s2),
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: layout.peerMaxWidth),
          child: Text(
            peer,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
        ),
      ),
    ],
  );
}
