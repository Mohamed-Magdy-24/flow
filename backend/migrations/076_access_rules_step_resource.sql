-- 080: a rule can be about one stage of an approval cycle.
--
-- A stage is what a rule is about, like a paper type or a field: "deny approve on the Accounts review
-- stage for this person" is one row whose resource is the stage. Making the stage part of the rule's
-- identity is also what keeps two stages held by the same role from being duplicates of each other.
--
-- The number on this file is provisional: the build lead assigns migration numbers at merge.

ALTER TABLE access_rules ADD COLUMN resource_step_id uuid REFERENCES workflow_steps(id) ON DELETE CASCADE;

-- The column list of allowed resource kinds lives in the table definition from 068.
ALTER TABLE access_rules DROP CONSTRAINT access_rules_resource_kind_check;
ALTER TABLE access_rules ADD CONSTRAINT access_rules_resource_kind_check CHECK (resource_kind IN (
  'global', 'factory', 'ownFactories', 'department', 'ownDepartment', 'documentType', 'step', 'paper',
  'field', 'report', 'screen', 'route'));

ALTER TABLE access_rules DROP CONSTRAINT access_rules_resource_shape;
ALTER TABLE access_rules ADD CONSTRAINT access_rules_resource_shape CHECK (
    (resource_kind IN ('global', 'ownFactories', 'ownDepartment')
       AND resource_site_id IS NULL AND resource_department_id IS NULL AND resource_document_type_id IS NULL
       AND resource_paper_id IS NULL AND resource_name IS NULL AND resource_counterpart_site_id IS NULL AND resource_step_id IS NULL)
    OR (resource_kind = 'factory'
       AND resource_site_id IS NOT NULL AND resource_department_id IS NULL AND resource_document_type_id IS NULL
       AND resource_paper_id IS NULL AND resource_name IS NULL AND resource_counterpart_site_id IS NULL AND resource_step_id IS NULL)
    OR (resource_kind = 'department'
       AND resource_department_id IS NOT NULL AND resource_site_id IS NULL AND resource_document_type_id IS NULL
       AND resource_paper_id IS NULL AND resource_name IS NULL AND resource_counterpart_site_id IS NULL AND resource_step_id IS NULL)
    OR (resource_kind = 'documentType'
       AND resource_document_type_id IS NOT NULL AND resource_site_id IS NULL AND resource_department_id IS NULL
       AND resource_paper_id IS NULL AND resource_name IS NULL AND resource_counterpart_site_id IS NULL AND resource_step_id IS NULL)
    OR (resource_kind = 'paper'
       AND resource_paper_id IS NOT NULL AND resource_site_id IS NULL AND resource_department_id IS NULL
       AND resource_document_type_id IS NULL AND resource_name IS NULL AND resource_counterpart_site_id IS NULL AND resource_step_id IS NULL)
    OR (resource_kind IN ('field', 'report', 'screen')
       AND resource_name IS NOT NULL AND resource_site_id IS NULL AND resource_department_id IS NULL
       AND resource_document_type_id IS NULL AND resource_paper_id IS NULL AND resource_counterpart_site_id IS NULL
       AND resource_step_id IS NULL)
    OR (resource_kind = 'route'
       AND resource_site_id IS NOT NULL AND resource_counterpart_site_id IS NOT NULL
       AND resource_counterpart_site_id <> resource_site_id AND resource_department_id IS NULL
       AND resource_document_type_id IS NULL AND resource_paper_id IS NULL AND resource_name IS NULL AND resource_step_id IS NULL)
    OR (resource_kind = 'step'
       AND resource_step_id IS NOT NULL AND resource_site_id IS NULL AND resource_department_id IS NULL
       AND resource_document_type_id IS NULL AND resource_paper_id IS NULL AND resource_name IS NULL
       AND resource_counterpart_site_id IS NULL)
);

CREATE INDEX access_rules_step_idx ON access_rules (resource_step_id) WHERE resource_step_id IS NOT NULL;
