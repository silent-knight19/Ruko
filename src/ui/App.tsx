export function App() {
  return (
    <main className="shell" aria-labelledby="ruko-title" data-app="ruko">
      <header>
        <p className="eyebrow">सावधानी पहले</p>
        <h1 id="ruko-title">रुको <span lang="en">(Ruko)</span></h1>
        <p>कॉल या मैसेज में क्या कहा गया, बताइए।</p>
      </header>
      <section className="panel" aria-labelledby="safety-title">
        <h2 id="safety-title">पहले सुरक्षित कदम उठाइए</h2>
        <ol>
          <li>संदिग्ध कॉल काटिए।</li>
          <li>पैसे मत भेजिए।</li>
          <li>बैंक का OTP या PIN मत बताइए।</li>
        </ol>
      </section>
      <section className="panel urgent" aria-labelledby="help-title">
        <h2 id="help-title">पैसे भेज दिए या खाते से कटे?</h2>
        <p>आर्थिक धोखाधड़ी का शक हो तो तुरंत 1930 और अपने बैंक के आधिकारिक नंबर पर संपर्क करें।</p>
      </section>
      <aside className="status" aria-label="निर्माण की स्थिति">
        <p>यह शुरुआती निर्माण है। अभी आवाज़, लिखकर विश्लेषण और धोखाधड़ी की पहचान उपलब्ध नहीं हैं।</p>
        <p>यह सावधानी की सलाह है, पक्का फैसला नहीं।</p>
      </aside>
    </main>
  );
}
