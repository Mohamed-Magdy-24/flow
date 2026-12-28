/**
 * A user may see a document-scoped notification only while they can see the document's factory:
 * cfo and gm are global, everyone else needs a user_sites row for the document's site — and a
 * live factory-scoped deny on reaching that factory (or a hard deny) closes it again, whoever
 * the deny is about, as long as it is about this recipient. `userRef` and `docRef` are SQL
 * column or parameter references.
 */
export const canSeeDocumentSql = (userRef: string, docRef: string): string => `(
  (EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ${userRef} AND r.top_approver AND r.active)
   OR EXISTS (SELECT 1 FROM user_sites us JOIN documents d ON d.site_id = us.site_id WHERE us.user_id = ${userRef} AND d.id = ${docRef}))
  AND NOT EXISTS (SELECT 1 FROM access_rules ar JOIN documents d ON d.id = ${docRef}
                   WHERE ar.effect = 'deny'
                     AND ar.action IN ('factory.access', 'visibility.otherFactories', '*')
                     AND (ar.expires_at IS NULL OR ar.expires_at > now())
                     AND ((ar.resource_kind = 'factory' AND ar.resource_site_id = d.site_id)
                          OR (ar.hard_deny AND ar.resource_kind IN ('global', 'ownFactories')))
                     AND (ar.subject_kind = 'everyone'
                          OR (ar.subject_kind = 'person' AND ar.subject_user_id = ${userRef})
                          OR (ar.subject_kind = 'role' AND EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                                                                    WHERE ur.user_id = ${userRef} AND r.code = ar.subject_role_code))
                          OR (ar.subject_kind = 'factory' AND EXISTS (SELECT 1 FROM user_sites us
                                                                       WHERE us.user_id = ${userRef} AND us.site_id = ar.subject_site_id))
                          OR (ar.subject_kind = 'department' AND EXISTS (SELECT 1 FROM users u
                                                                          WHERE u.id = ${userRef} AND u.department_id = ar.subject_department_id)))))`;
