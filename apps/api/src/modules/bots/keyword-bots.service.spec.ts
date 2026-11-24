import { keywordMatches, normalizeKeywords } from './keyword-bots.service';

describe('keyword bot matching', () => {
  it('normalises, lower-cases and de-duplicates keywords', () => {
    expect(normalizeKeywords(' Price, price ,COST\n,')).toEqual(['price', 'cost']);
    expect(normalizeKeywords(['A', 'a', ''])).toEqual(['a']);
    expect(normalizeKeywords(undefined)).toEqual([]);
  });

  it('CONTAINS matches inside a sentence, ignoring case', () => {
    expect(keywordMatches('What is the PRICE of this?', ['price'], 'CONTAINS')).toBe(true);
    expect(keywordMatches('hello', ['price'], 'CONTAINS')).toBe(false);
  });

  it('EXACT only matches the whole trimmed message', () => {
    expect(keywordMatches('  Hi ', ['hi'], 'EXACT')).toBe(true);
    expect(keywordMatches('hi there', ['hi'], 'EXACT')).toBe(false);
  });

  it('STARTS_WITH matches only at the beginning', () => {
    expect(keywordMatches('order status please', ['order'], 'STARTS_WITH')).toBe(true);
    expect(keywordMatches('my order status', ['order'], 'STARTS_WITH')).toBe(false);
  });

  it('never matches an empty message', () => {
    expect(keywordMatches('   ', ['a'], 'CONTAINS')).toBe(false);
  });
});
