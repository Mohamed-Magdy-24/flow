part of '../document_sections.dart';

extension _TimelineSectionParts1 on TimelineSection {
  /// Loads the picture one stage's approver gave, or null when there is none to show.

  String _role(int stepNo) {
    final steps = _maps(doc.value('workflowSteps'));
    for (final s in steps) {
      if ((s.number('stepNo'))?.toInt() != stepNo) continue;
      // A subflow stage is held by nobody: it waits on a linked paper of the invoked type.
      if (s.value('actionKind') == 'subflow') {
        final type = s.value('subflowTypeCode');
        return type == null || '$type'.isEmpty
            ? t('canvas.kind.subflow')
            : t('canvas.subflowWaiting')
                  .replaceAll('{type}', Strings.ltr('$type'));
      }
      return s.hasValue('assigneeName')
          ? Strings.iso('${s.value('assigneeName')}')
          : t('roles.${s.value('roleCode')}');
    }
    return t('roles.standard_user');
  }
}
