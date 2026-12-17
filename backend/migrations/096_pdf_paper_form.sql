-- 096: a paper type may carry its printed form as a PDF template.
-- The template file lives in attachment storage; pdf_fields is the confirmed
-- field map (label, kind, page, exact coordinates, signature role per line)
-- detected on upload and adjusted once by an admin. The print offsets are
-- the Epson/pre-printed-stock alignment calibration, in PDF points, applied
-- to inputs-only printing so entered data lands on the printed blanks.
ALTER TABLE document_types ADD COLUMN pdf_template_key text;
ALTER TABLE document_types ADD COLUMN pdf_template_name text;
ALTER TABLE document_types ADD COLUMN pdf_fields jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE document_types ADD COLUMN pdf_print_offset_x numeric NOT NULL DEFAULT 0;
ALTER TABLE document_types ADD COLUMN pdf_print_offset_y numeric NOT NULL DEFAULT 0;
