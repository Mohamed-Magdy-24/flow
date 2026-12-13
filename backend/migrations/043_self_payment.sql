-- 043: whether the person who approved a stage of a document may also record its payment.
-- Off by default: the CFO turns it on per document type when the office is too small to separate the two.
ALTER TABLE document_types ADD COLUMN allow_self_payment boolean NOT NULL DEFAULT false;
