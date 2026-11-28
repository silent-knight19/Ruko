import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../src/ui/App';

describe('typed journey shell',()=>{
  const markup=renderToStaticMarkup(<App/>);
  it('renders Ruko and three stop-first instructions',()=>{
    expect(markup).toContain('data-app="ruko"');
    expect(markup).toContain('संदिग्ध कॉल काटिए।');
    expect(markup).toContain('पैसे मत भेजिए।');
    expect(markup).toContain('बैंक का OTP या PIN मत बताइए।');
  });
  it('exposes urgent help and the unknown call gate before any description',()=>{
    expect(markup).toContain('पैसे भेज दिए या खाते से कटे?');
    expect(markup).toContain('1930');
    expect(markup).toContain('आवाज़ बंद है');
  });
  it('honestly marks media unavailable while exposing typing and examples',()=>{
    expect(markup).toContain('आवाज़ की सुविधा अभी उपलब्ध नहीं है');
    expect(markup).toContain('लिखकर बताइए');
    expect(markup).toContain('उदाहरण / स्थिति चुनें');
    expect(markup).toContain('disabled=""');
  });
});
