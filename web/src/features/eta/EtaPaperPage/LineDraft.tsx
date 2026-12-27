import '.././EtaPages.css';

export interface LineDraft {
  description: string;
  itemType: 'EGS' | 'GS1';
  itemCode: string;
  unitType: string;
  quantity: string;
  unitPrice: string;
  discountRate: string;
  taxKey: string;
}
