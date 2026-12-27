import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:material_ui/material_ui.dart';

/// The greeting line and, once the counts are in, the waiting subtitle.
class HomeGreetingHeader extends StatelessWidget {
  const HomeGreetingHeader({super.key, required this.dto});

  final HomeViewDto dto;

  @override
  Widget build(BuildContext context) {
    final subtitle = dto.subtitle;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        PageIn(
          child: Text(
            dto.greetingLine,
            style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2),
          ),
        ),
        if (subtitle != null) ...[
          const SizedBox(height: Tk.s2),
          PageIn(
            child: Text(
              subtitle,
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
          ),
        ],
      ],
    );
  }
}
