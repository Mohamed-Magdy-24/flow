import { describe, expect, it } from 'vitest';
import { insertMentionText, removeMentionText } from './chatMentionText';

describe('insertMentionText', () => {
  it('writes @name at the cursor with room to keep typing, as mobile does', () => {
    expect(insertMentionText('', 0, 'Omar Adel', 4000)).toEqual({ text: '@Omar Adel ', cursor: 11 });
    expect(insertMentionText('please check', 12, 'Omar', 4000)).toEqual({ text: 'please check @Omar ', cursor: 19 });
    expect(insertMentionText('ask  about it', 4, 'Omar', 4000)).toEqual({ text: 'ask @Omar about it', cursor: 10 });
    expect(insertMentionText('askabout it', 3, 'Omar', 4000)).toEqual({ text: 'ask @Omar about it', cursor: 10 });
  });

  it('writes an Arabic name in logical order', () => {
    expect(insertMentionText('راجع ', 5, 'أحمد سامي', 4000)).toEqual({ text: 'راجع @أحمد سامي ', cursor: 16 });
  });

  it('refuses a pick past the 4000 cap whole, exact fit lands', () => {
    expect(insertMentionText('x'.repeat(3996), 3996, 'Omar', 4000)).toBeNull();
    const exact = insertMentionText('x'.repeat(3993), 3993, 'Omar', 4000);
    expect(exact?.text.length).toBe(4000);
    expect(insertMentionText('hi', 2, '  ', 4000)).toBeNull();
  });
});

describe('removeMentionText', () => {
  it('takes the @name and one joining space back out, either side', () => {
    expect(removeMentionText('@Omar please check', 'Omar', 18).text).toBe('please check');
    expect(removeMentionText('hi @Omar please', 'Omar', 15).text).toBe('hi please');
    expect(removeMentionText('hi @Omar', 'Omar', 8).text).toBe('hi');
    expect(removeMentionText('@Omar', 'Omar', 5).text).toBe('');
    expect(removeMentionText('hi @Omar, check', 'Omar', 15).text).toBe('hi, check');
    expect(removeMentionText('(@Omar) check', 'Omar', 13).text).toBe('() check');
  });

  it('closes an Arabic sentence up cleanly', () => {
    expect(removeMentionText('@أحمد سامي راجع الورقة', 'أحمد سامي', 0).text).toBe('راجع الورقة');
    expect(removeMentionText('راجع @أحمد سامي الورقة', 'أحمد سامي', 0).text).toBe('راجع الورقة');
  });

  it('never takes an email, a longer word, or a longer-named person', () => {
    expect(removeMentionText('mail a@Omar today', 'Omar', 0).text).toBe('mail a@Omar today');
    expect(removeMentionText('@OmarX check', 'Omar', 0).text).toBe('@OmarX check');
    expect(removeMentionText('@Omar Adel @Omar check', 'Omar', 0, ['Omar Adel']).text).toBe('@Omar Adel check');
    expect(removeMentionText('@Omar Adel check', 'Omar Adel', 0, ['Omar']).text).toBe('check');
  });

  it('removes one of two identical names and keeps the cursor honest', () => {
    const edit = removeMentionText('@Omar @Omar check', 'Omar', 17);
    expect(edit).toEqual({ text: '@Omar check', cursor: 11 });
    expect(removeMentionText('hi @Omar please', 'Omar', 2).cursor).toBe(2);
  });
});
