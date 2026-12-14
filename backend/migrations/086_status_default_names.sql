-- The statuses a type was born with get the words a person reads, so the printed sheet and the PDF stop
-- showing "Stage 2". Only rows with no name at all are touched: a name is NULL until someone renames a
-- status, so a status still carrying its seeded default is exactly a row with a NULL name, and this
-- cannot overwrite words an admin chose. A code this list does not recognise keeps its NULL name and the
-- synthesised fallback rather than acquiring a wrong one.
UPDATE document_type_statuses
SET name_en = v.en, name_ar = v.ar
FROM (VALUES
  ('DRAFT', 'Draft', 'مسودة'),
  ('APPROVED', 'Approved', 'معتمد'),
  ('PAID', 'Paid', 'مدفوع'),
  ('CANCELLED', 'Cancelled', 'ملغي'),
  ('RETURNED', 'Returned', 'مُرتجع'),
  ('RETURNED_TO_ADMIN', 'Returned to Accounts Admin', 'مُرتجع إلى أدمن الحسابات'),
  ('AT_PURCHASING', 'At purchasing', 'لدى المشتريات')
) AS v(code, en, ar)
WHERE document_type_statuses.code = v.code
  AND document_type_statuses.name_en IS NULL
  AND document_type_statuses.name_ar IS NULL;

-- A stage is the review it is, not its number. The approvals table already carries the stage number.
UPDATE document_type_statuses
SET name_en = 'In review', name_ar = 'قيد المراجعة'
WHERE code ~ '^STAGE_[0-9]+$'
  AND name_en IS NULL
  AND name_ar IS NULL;
