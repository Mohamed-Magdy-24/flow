import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/productivity/whatsapp_deliveries.dart';
import 'package:flow_mobile/features/productivity/whatsapp_deliveries_cubit.dart';

/// Recent WhatsApp deliveries (#63) under the send form: what Meta last
/// reported for each message sent as the company number, recipients
/// masked, failures carrying Meta's error code. The server only answers
/// announcement senders; anyone else does not see this card.
class WhatsAppDeliveriesCard extends StatelessWidget {
  const WhatsAppDeliveriesCard({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocSelector<
      WhatsAppDeliveriesCubit,
      List<WhatsAppDelivery>?,
      List<WhatsAppDelivery>?
    >(
      selector: (deliveries) => deliveries,
      builder: (context, deliveries) {
        if (deliveries == null) return const SizedBox.shrink();
        final t = context.watch<LocaleCubit>().state;
        return Padding(
          padding: const EdgeInsets.only(top: Tk.s4),
          child: FlowCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('whatsappDeliveries'),
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
                if (deliveries.isEmpty) ...[
                  const SizedBox(height: Tk.s2),
                  Text(
                    t('whatsappNoDeliveries'),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ],
                for (final delivery in deliveries)
                  WhatsAppDeliveryRow(delivery: delivery, strings: t),
              ],
            ),
          ),
        );
      },
    );
  }
}

/// One delivery: its status badge beside the masked recipient, the
/// moment Meta last reported, the sender and any Meta error code.
class WhatsAppDeliveryRow extends StatelessWidget {
  const WhatsAppDeliveryRow({
    super.key,
    required this.delivery,
    required this.strings,
  });

  final WhatsAppDelivery delivery;
  final Strings strings;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          FlowBadge(delivery.status.label(strings), tone: delivery.status.tone),
          const SizedBox(width: Tk.s2),
          Expanded(
            child: Text(
              delivery.detailLine(strings),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          ),
        ],
      ),
    );
  }
}
