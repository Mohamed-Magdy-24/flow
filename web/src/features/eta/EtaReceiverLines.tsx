import type { Dispatch, SetStateAction } from 'react';
export type EtaReceiver = { type: 'B' | 'P' | 'F'; id: string; name: string; address: {[key: string]: string}; invoiceDate: string; paymentTerms: string };
import type { PayloadDto } from '../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Button, Card, Input, Select, Textarea } from '../../design-system/components';
import { DateField } from '../../shared/DateField';
import type { LineDraft } from './EtaPaperPage/LineDraft';
import { EMPTY_LINE } from './EtaPaperPage/EmptyLine';

export function EtaReceiverCard({ receiver, setReceiver, errors, canEdit }: {
  receiver: EtaReceiver; setReceiver: Dispatch<SetStateAction<EtaReceiver>>;
  errors: {[key: string]: string}; canEdit: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Card title={t('eta.receiverTitle')}>
      <div className="eta__grid">
        <Select label={t('eta.receiverType')} required value={receiver.type}
          onChange={(event) => setReceiver({ ...receiver, type: event.target.value as 'B' | 'P' | 'F' })}
          disabled={!canEdit}>
          <option value="B">{t('eta.receiverB')}</option>
          <option value="P">{t('eta.receiverP')}</option>
          <option value="F">{t('eta.receiverF')}</option>
        </Select>
        <Input label={t('eta.receiverId')} required hint={t('eta.receiverIdHint')} value={receiver.id}
          onChange={(event) => setReceiver({ ...receiver, id: event.target.value })} maxLength={30}
          disabled={!canEdit} dir="ltr" error={errors['receiver.id']} />
        <Input label={t('eta.receiverName')} required value={receiver.name}
          onChange={(event) => setReceiver({ ...receiver, name: event.target.value })} maxLength={200}
          disabled={!canEdit} error={errors['receiver.name']} />
        <DateField label={t('eta.invoiceDate')} required value={receiver.invoiceDate}
          onChange={(value) => setReceiver({ ...receiver, invoiceDate: value })} disabled={!canEdit}
          error={errors.invoiceDate} />
        {['governate', 'regionCity', 'street', 'buildingNumber', 'postalCode'].map((field) => (
          <Input key={field} label={t(`eta.${field}`)} optional={field === 'postalCode'} required={field !== 'postalCode'} value={receiver.address[field] ?? ''}
            onChange={(event) => setReceiver({ ...receiver, address: { ...receiver.address, [field]: event.target.value } })}
            maxLength={field === 'street' ? 200 : 100} disabled={!canEdit}
            dir={field === 'postalCode' ? 'ltr' : undefined} />
        ))}
      </div>
      <Textarea label={t('eta.paymentTerms')} optional value={receiver.paymentTerms}
        onChange={(event) => setReceiver({ ...receiver, paymentTerms: event.target.value })}
        maxLength={500} disabled={!canEdit} rows={2} />
    </Card>
  );
}

export function EtaLinesCard({ lines, setLines, codes, canEdit, amount }: {
  lines: LineDraft[]; setLines: (lines: LineDraft[]) => void;
  codes: PayloadDto[]; canEdit: boolean; amount: string | null;
}) {
  const { t } = useTranslation();
  return (
    <Card title={t('eta.linesTitle')}>
      <p className="eta__hint">{t('eta.linesHint', { amount: amount ?? '—' })}</p>
      <div className="eta__lines">
        {lines.map((line, index) => (
          <div className="eta__line" key={index}>
            <Input label={t('eta.lineDescription')} required value={line.description}
              onChange={(event) => setLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item))}
              maxLength={500} disabled={!canEdit} />
            <Input label={t('eta.itemCode')} required value={line.itemCode}
              onChange={(event) => setLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, itemCode: event.target.value } : item))}
              maxLength={100} disabled={!canEdit} dir="ltr" />
            <Select label={t('eta.itemType')} required value={line.itemType}
              onChange={(event) => setLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, itemType: event.target.value as 'EGS' | 'GS1' } : item))}
              disabled={!canEdit}>
              <option value="EGS">EGS</option><option value="GS1">GS1</option>
            </Select>
            {([
              ['unitType', 'eta.unitType'], ['quantity', 'eta.quantity'], ['unitPrice', 'eta.unitPrice'], ['discountRate', 'eta.discountRate'],
            ] as const).map(([field, label]) => (
              <Input key={field} label={t(label)} value={line[field]}
                required={field !== 'discountRate'} optional={field === 'discountRate'}
                onChange={(event) => setLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: event.target.value } : item))}
                inputMode={field === 'quantity' || field === 'unitPrice' || field === 'discountRate' ? 'decimal' : undefined}
                disabled={!canEdit} dir={field === 'unitType' ? 'ltr' : 'ltr'} />
            ))}
            <Select label={t('eta.taxLabel')} required value={line.taxKey}
              onChange={(event) => setLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, taxKey: event.target.value } : item))}
              disabled={!canEdit}>
              <option value="">{t('eta.chooseTax')}</option>
              {codes.filter((code) => code.active).map((code) => (
                <option key={`${code.code}|${code.subtype}`} value={`${code.code}|${code.subtype}`}>
                  {code.code}{code.subtype ? ` / ${code.subtype}` : ''} · {Number(code.rate).toFixed(2)}%
                </option>
              ))}
            </Select>
            {canEdit && lines.length > 1 && (
              <Button variant="ghost" size="sm" onClick={() => setLines(lines.filter((_, itemIndex) => itemIndex !== index))}>
                {t('common.delete')}
              </Button>
            )}
          </div>
        ))}
      </div>
      {canEdit && (
        <div className="eta__actions">
          <Button variant="secondary" size="sm" onClick={() => setLines([...lines, { ...EMPTY_LINE }])}>
            {t('eta.addLine')}
          </Button>
        </div>
      )}
    </Card>
  );
}
