/** One paper a person decided, with the time he held it and who holds it now. */
export interface DecisionTimePaper {
  documentId: string;
  number: string | null;
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  stepNo: number;
  roleCode: string;
  from: string;
  to: string;
  hours: number;
  decision: 'approved' | 'returned';
  currentStepNo: number;
  currentHolder: string;
}

export interface DecisionTimePerson {
  userId: string;
  name: string;
  roleCode: string;
  hasPhoto: boolean;
  decidedCount: number;
  avgHours: number;
  totalHours: number;
  papers: DecisionTimePaper[];
}

/** His average-decision report: a card per person, and the average per paper type. */
export interface DecisionTimeReport {
  people: DecisionTimePerson[];
  byType: { typeCode: string; nameEn: string; nameAr: string; avgHours: number; count: number }[];
  truncated: boolean;
}
