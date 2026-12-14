import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { FieldsNotShared } from './FieldsNotShared';

/**
 * A paper with fields missing must not read as a paper nobody filled in. The line names what was
 * withheld, in the reader's language, and a paper with nothing withheld shows no line at all.
 */
describe('the line under a paper that left fields out', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('names the withheld fields in English', async () => {
    await i18n.changeLanguage('en');
    render(<FieldsNotShared names={['Justification', 'Cost centre']} />);
    expect(screen.getByText('Not shared with you: Justification, Cost centre')).toBeInTheDocument();
  });

  it('says the same thing in Arabic', async () => {
    await i18n.changeLanguage('ar');
    render(<FieldsNotShared names={['المبرر']} />);
    expect(screen.getByText('غير متاح لك: المبرر')).toBeInTheDocument();
  });

  it('joins two Arabic names with the Arabic comma, not a Latin one', async () => {
    await i18n.changeLanguage('ar');
    render(<FieldsNotShared names={['المبرر', 'مركز التكلفة']} />);
    expect(screen.getByText('غير متاح لك: المبرر، مركز التكلفة')).toBeInTheDocument();
  });

  it('shows no line at all when nothing was withheld', async () => {
    await i18n.changeLanguage('en');
    const { container } = render(<FieldsNotShared names={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
