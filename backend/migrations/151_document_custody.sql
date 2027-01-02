-- 151: the paper says, at upload, whether it is custody on a person or a charge on the budget.
--
-- His 17.7: when he uploads the paper he chooses whether it is custody or not, even for an
-- administrative paper or an advance that is not custody. So the choice is a column on the paper,
-- written once when the draft is created, and the person it is on is the paper's own holder (the
-- creator, or whoever it was raised for).
--
-- 17.5 says what the two sides mean: some papers are taken as custody on the person, and other
-- papers come from the department budget. A custody paper is therefore not a charge on the
-- department's line, which is why the budget queries exclude it (budget-service).
ALTER TABLE public.documents
  ADD COLUMN custody boolean NOT NULL DEFAULT false,
  ADD COLUMN custody_holder_id uuid REFERENCES public.users (id);

COMMENT ON COLUMN public.documents.custody IS
  'Custody on a person (عهدة), chosen at upload: money he must settle, not a charge on the department budget.';
COMMENT ON COLUMN public.documents.custody_holder_id IS
  'The person the custody is on; set when custody is true, null otherwise.';

-- The custody page of 17.6 reads one person's papers, so the holder is the lookup.
CREATE INDEX documents_custody_holder_idx ON public.documents (custody_holder_id)
  WHERE custody;
