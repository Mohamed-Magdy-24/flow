import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_greeting_header.dart';
import 'package:material_ui/material_ui.dart';

/// Home when the counts never arrived: greeting and a retry, never zeros.
class HomeFailedPage extends StatelessWidget {
  const HomeFailedPage({
    super.key,
    required this.dto,
    required this.strings,
    required this.message,
    required this.onRetry,
  });

  final HomeViewDto dto;
  final Strings strings;
  final String message;
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) => FlowRefreshIndicator(
    onRefresh: onRetry,
    child: ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: EdgeInsets.fromLTRB(
        FlowResponsive.of(context).pagePad,
        Tk.s5,
        FlowResponsive.of(context).pagePad,
        Tk.s8,
      ),
      children: [
        HomeGreetingHeader(dto: dto),
        const SizedBox(height: Tk.s4),
        FlowFailed(
          message: message,
          onRetry: onRetry,
          retryLabel: strings('retry'),
        ),
      ],
    ),
  );
}
