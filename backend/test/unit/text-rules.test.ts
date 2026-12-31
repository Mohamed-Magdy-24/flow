import { describe, expect, it } from 'vitest';
import { emailDomainProblem, nameProblems, numberTextProblems } from '../../src/domain/text-rules.js';

describe('a name carries no digit', () => {
  it('accepts a name in either language, with punctuation and spaces', () => {
    for (const name of ['Ahmed Hassan', 'شركة النيل للصناعات', "O'Brien", 'Nile Industries (Egypt)', '  Mona  ']) {
      expect(nameProblems(name)).toEqual([]);
    }
  });

  it('refuses a digit anywhere, in either numbering system', () => {
    expect(nameProblems('Ahmed 2nd')).toEqual(['name_digits']);
    expect(nameProblems('Factory 2024')).toEqual(['name_digits']);
    expect(nameProblems('الإنتاج ٢')).toEqual(['name_digits']);
  });

  it('refuses an empty name, a control character and a name past the limit', () => {
    expect(nameProblems('   ')).toEqual(['name_empty']);
    expect(nameProblems('Line\nBreak')).toEqual(['name_control']);
    expect(nameProblems('a'.repeat(121))).toEqual(['name_too_long']);
  });
});

describe('a number carries no letter', () => {
  it('accepts figures with the punctuation a figure uses', () => {
    for (const value of ['12', '12.50', '1,200.00', '-3', ' 0 ']) expect(numberTextProblems(value)).toEqual([]);
  });

  it('refuses a letter in either language', () => {
    expect(numberTextProblems('12a')).toEqual(['number_letters']);
    expect(numberTextProblems('12 جنيه')).toEqual(['number_letters']);
    expect(numberTextProblems('')).toEqual(['number_empty']);
  });
});

describe('a company email', () => {
  it('accepts the company domain and its subdomains', () => {
    for (const email of ['mona@flow', 'mona.adel@flow', 'mona@flow.com', 'mona@flow.co.uk', 'MONA@FLOW']) {
      expect(emailDomainProblem(email)).toBeNull();
    }
  });

  it('refuses any other domain, including one that merely contains the word', () => {
    for (const email of ['mona@gmail.com', 'mona@myflow.com', 'mona@flowing.com', 'mona@flow.']) {
      expect(emailDomainProblem(email)).toBe('email_domain');
    }
  });
});
