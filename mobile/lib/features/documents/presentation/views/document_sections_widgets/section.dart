part of '../document_sections.dart';

class _Section extends StatelessWidget {
  const _Section(this.title, this.icon, this.children);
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
