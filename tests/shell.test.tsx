import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../src/ui/App';

describe('foundation safety shell', () => {
  const markup = renderToStaticMarkup(<App />);

  it('renders the Ruko identity and three stop-first instructions', () => {
    expect(markup).toContain('data-app="ruko"');
    expect(markup).toContain('संदिग्ध कॉल काटिए।');
    expect(markup).toContain('पैसे मत भेजिए।');
    expect(markup).toContain('बैंक का OTP या PIN मत बताइए।');
  });

  it('keeps urgent financial guidance visible without a classifier', () => {
    expect(markup).toContain('1930');
    expect(markup).toContain('अपने बैंक के आधिकारिक नंबर');
  });

  it('explicitly identifies unavailable functionality instead of faking a demo', () => {
    expect(markup).toContain('अभी आवाज़, लिखकर विश्लेषण और धोखाधड़ी की पहचान उपलब्ध नहीं हैं।');
    expect(markup).not.toContain('<button');
  });
});
