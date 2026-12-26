import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/brand_widgets.dart';
import 'package:flow_mobile/core/theme/surfaces.dart';

/// Shared loading / empty / error states (reusable across features).
class FlowLoadingView extends StatelessWidget {
  const FlowLoadingView({super.key, this.size = 64, this.inCard = false});
  final double size;
  final bool inCard;
  @override
  Widget build(BuildContext context) {
    final loading = Center(child: FlowLoading(size: size));
    return inCard ? FlowCard(child: loading) : loading;
  }
}

class FlowEmptyView extends StatelessWidget {
  const FlowEmptyView({super.key, required this.message, this.icon});
  final String message;
  final IconData? icon;
  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon ?? Icons.inbox_outlined, size: 40),
          const SizedBox(height: 12),
          Text(message, textAlign: TextAlign.center),
        ],
      ),
    ),
  );
}

class FlowErrorView extends StatelessWidget {
  const FlowErrorView({
    super.key,
    required this.message,
    this.onRetry,
    this.retryLabel,
  });
  final String message;
  final VoidCallback? onRetry;
  final String? retryLabel;
  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.error_outline, size: 40),
          const SizedBox(height: 12),
          Text(message, textAlign: TextAlign.center),
          if (onRetry != null) ...[
            const SizedBox(height: 12),
            FilledButton(
              onPressed: onRetry,
              child: Text(retryLabel ?? 'Retry'),
            ),
          ],
        ],
      ),
    ),
  );
}
