import { useTranslation } from 'react-i18next';
import { Card } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { SignatureCard } from '../account/SignatureCard';
import './SignaturesPage.css';

/**
 * The dedicated home for this account's signatures: keep several, choose the active one that
 * approvals carry, and add new ones by drawing or by photographing a signature on paper.
 */
export function SignaturesPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('nav.signatures')} subtitle={t('signatures.subtitle')} />
      <div className="signatures-page">
        <Card>
          <h3 className="card__title">{t('signatures.howTitle')}</h3>
          <ol className="signatures-page__steps">
            <li>{t('signatures.stepWrite')}</li>
            <li>{t('signatures.stepPhotograph')}</li>
            <li>{t('signatures.stepUpload')}</li>
            <li>{t('signatures.stepActivate')}</li>
          </ol>
          <p className="signatures-page__note">{t('signatures.photoNote')}</p>
        </Card>
        <SignatureCard />
      </div>
    </>
  );
}
