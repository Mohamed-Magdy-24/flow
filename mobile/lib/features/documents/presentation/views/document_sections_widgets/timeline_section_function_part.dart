part of '../document_sections.dart';

extension _TimelineSectionParts1 on TimelineSection {
  /// Loads the picture one stage's approver gave, or null when there is none to show.

  String _role(int stepNo) {
    final steps = _maps(doc['workflowSteps']);
    for (final s in steps) {
      if ((s['stepNo'] as num?)?.toInt() != stepNo) continue;
      // A subflow stage is held by nobody: it waits on a linked paper of the invoked type.
      if (s['actionKind'] == 'subflow') {
        final type = s['subflowTypeCode'];
        return type == null || '$type'.isEmpty
            ? t('canvas.kind.subflow')
            : t('canvas.subflowWaiting')
                  .replaceAll('{type}', Strings.ltr('$type'));
      }
      return s['assigneeName'] != null
          ? Strings.iso('${s['assigneeName']}')
          : t('roles.${s['roleCode']}');
    }
    return t('roles.standard_user');
  }
}
