import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// One titled card of the document page.
class DocumentPanelCard extends StatelessWidget {
  const DocumentPanelCard(this.title, this.icon, this.children, {super.key});

  final String title;
  final IconData icon;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s4),
    child: SizedBox(
      width: double.infinity,
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CardTitle(title, icon: icon),
            ...children,
          ],
        ),
      ),
    ),
  );
}
