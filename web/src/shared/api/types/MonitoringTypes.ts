/** One paper behind a measure on the monitoring screen. */
export interface MeasurePaper {
  id: string;
  number: string | null;
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  status: string;
  amount: string;
  currency: string;
  createdAt: string;
  personName: string;
  personId: string;
}
