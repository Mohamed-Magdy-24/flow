import { Card } from '../../../design-system/components';
import { useSignatureCard } from '../useSignatureCard';
import { SignatureEditor, SignatureList } from '../SignatureCardViews';

export function SignatureCard() {
  const state = useSignatureCard();
  const { t } = state;
  return (
    <Card>
      <h3 className="card__title">{t('account.signatureTitle')}</h3>
      <p className="signature-card__body">{t('account.signatureBody')}</p>
      <SignatureList state={state} />
      <SignatureEditor state={state} />
    </Card>
  );
}
