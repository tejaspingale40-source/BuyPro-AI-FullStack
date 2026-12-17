import { InrCurrencyPipe } from './inr-currency.pipe';

describe('InrCurrencyPipe', () => {
  const pipe = new InrCurrencyPipe();

  it('formats rupee amounts with Indian digit grouping and preserves paise', () => {
    expect(pipe.transform(499)).toBe('₹499');
    expect(pipe.transform(1299)).toBe('₹1,299');
    expect(pipe.transform(150000)).toBe('₹1,50,000');
    expect(pipe.transform(89.99)).toBe('₹89.99');
  });

  it('renders no currency for absent or invalid amounts', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(Number.NaN)).toBe('');
  });
});
