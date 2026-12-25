part of '../cycle_graph.dart';

String _labelOf(CycleGraphNodeData node, Strings t) {
  if (node.ownerName != null && node.ownerName!.isNotEmpty) {
    return Strings.iso(node.ownerName!);
  }
  if (node.label.startsWith('canvas.')) return t(node.label);
  if (node.ownerRole != null && node.label == node.ownerRole) {
    final named = t('roles.${node.ownerRole}');
    return named == 'roles.${node.ownerRole}' ? node.ownerRole! : named;
  }
  return node.label;
}
