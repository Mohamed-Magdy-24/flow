import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_run_detail_dto.dart';

/// One labelled fact on a card, the way the web's run page lists its meta.
class AutomationFactRow extends StatelessWidget {
  const AutomationFactRow({super.key, required this.fact});

  final AutomationFactDto fact;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s2),
    child: LayoutBuilder(
      builder: (context, box) => Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: (box.maxWidth * 0.38).clamp(72.0, 150.0),
            child: Text(
              fact.label,
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
          ),
          const SizedBox(width: Tk.s2),
          Expanded(
            child: Text(
              fact.value,
              textDirection: fact.ltr ? TextDirection.ltr : null,
              style: fact.mono
                  ? flowMono(Tk.tXs, height: 1.45)
                  : flowText(Tk.tXs, height: 1.45),
            ),
          ),
        ],
      ),
    ),
  );
}

/// The run's meta card: workflow, status, version, paper, actor, times.
class AutomationMetaCard extends StatelessWidget {
  const AutomationMetaCard({
    super.key,
    required this.title,
    required this.facts,
  });

  final String title;
  final List<AutomationFactDto> facts;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CardTitle(title),
        for (final fact in facts) AutomationFactRow(fact: fact),
      ],
    ),
  );
}

/// The event that woke the run, as it arrived.
class AutomationEventCard extends StatelessWidget {
  const AutomationEventCard({
    super.key,
    required this.title,
    required this.body,
  });

  final String title;
  final String body;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CardTitle(title),
        Text(
          body,
          textDirection: TextDirection.ltr,
          style: flowMono(Tk.tXs, height: 1.45),
        ),
      ],
    ),
  );
}
