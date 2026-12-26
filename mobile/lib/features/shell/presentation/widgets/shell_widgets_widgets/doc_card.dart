part of '../shell_widgets.dart';

class DocCard extends StatelessWidget {
  const DocCard({
    super.key,
    required this.doc,
    required this.t,
    required this.onTap,
  });
  final Map<String, dynamic> doc;
  final Strings t;
  final VoidCallback onTap;

  Widget _amountRow(num? step, num? total) {
    final amount = doc['amount'];
    final currency = '${doc['currency'] ?? ''}';
    return amount != null || step != null
        ? Row(
            children: [
              if (amount != null)
                Text(
                  Strings.ltr(formatMoney(amount, currency)),
                  textDirection: TextDirection.ltr,
                  style: flowText(
                    Tk.t2xs,
                    w: FontWeight.w600,
                    color: Palette.muted,
                  ),
                ),
              const Spacer(),
              if (step != null && total != null)
                Text(
                  Strings.ltr('$step/$total'),
                  textDirection: TextDirection.ltr,
                  style: flowText(
                    Tk.t2xs,
                    w: FontWeight.w600,
                    color: Palette.subtle,
                  ),
                ),
            ],
          )
        : const SizedBox.shrink();
  }

  @override
  Widget build(BuildContext context) {
    final status = doc['status'] as String;
    final step = doc['currentStep'] as num?;
    final total =
        (doc['workflowSteps'] as List?)?.length ?? (doc['stepTotal'] as num?);
    final amount = doc['amount'];
    final currency = '${doc['currency'] ?? ''}';
    return FlowCard(
      onTap: onTap,
      padding: const EdgeInsets.all(Tk.s3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Row(
                  children: [
                    Flexible(
                      child: Text(
                        '${doc['number'] ?? ''}',
                        textDirection: TextDirection.ltr,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: flowText(
                          Tk.t2xs,
                          w: FontWeight.w700,
                          color: Palette.accent,
                          letter: -0.02,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              FlowBadge(t(status), tone: statusTone(status)),
            ],
          ),
          const SizedBox(height: Tk.s1),
          Text(
            '${doc['summary']}',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: flowText(
              Tk.tSm,
              w: FontWeight.w600,
              color: Palette.text,
              height: 1.35,
            ),
          ),
          if (total != null && total > 0) ...[
            const SizedBox(height: Tk.s2),
            _StageStrip(step: step?.toInt(), total: total.toInt()),
          ],
          if (amount != null || step != null) ...[
            const SizedBox(height: Tk.s2),
            _amountRow(step, total),
          ],
        ],
      ),
    );
  }
}
