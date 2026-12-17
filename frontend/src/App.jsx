import { useEffect, useState } from "react";
import { postJson } from "./api.js";
import Admin from "./Admin.jsx";

const money = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;
const today = new Date().toISOString().slice(0, 10);

function usePage() {
  const currentPage = () => {
    if (window.location.pathname.startsWith("/admin")) return "admin";
    if (window.location.pathname === "/get-quote") return "quote";
    if (window.location.pathname === "/contact") return "contact";
    return window.location.hash.slice(1) || "home";
  };
  const [page, setPage] = useState(currentPage);

  useEffect(() => {
    const onLocationChange = () => setPage(currentPage());
    window.addEventListener("hashchange", onLocationChange);
    window.addEventListener("popstate", onLocationChange);
    return () => {
      window.removeEventListener("hashchange", onLocationChange);
      window.removeEventListener("popstate", onLocationChange);
    };
  }, []);

  return page;
}

function Header({ page }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const nav = [
    ["/", "home", "Home"],
    ["/get-quote", "quote", "Solar quote"],
    ["/contact", "contact", "Book a site visit"]
  ];

  return (
    <>
      <div className="announcement">Make the switch to cleaner energy with Solar Suryaghar.</div>
      <header className="site-header">
        <a className="brand" href="/" aria-label="Solar Suryaghar home">
          <span className="brand-mark" aria-hidden="true"><span>☀</span><i /></span>
          <span>Solar <strong>Suryaghar</strong></span>
        </a>
        <button className="menu-toggle" type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>Menu</button>
        <nav className={menuOpen ? "navigation open" : "navigation"} aria-label="Main navigation">
          {nav.map(([href, target, label]) => (
            <a key={target} className={page === target ? "active" : ""} href={href} onClick={() => setMenuOpen(false)}>{label}</a>
          ))}
          <a className="button button-yellow nav-cta" href="/get-quote" onClick={() => setMenuOpen(false)}>Get a quote <span aria-hidden="true">↗</span></a>
          <a className="crm-entry-link" href="/admin">Team sign in</a>
        </nav>
      </header>
    </>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <a className="brand footer-brand" href="/"><span className="brand-mark" aria-hidden="true"><span>☀</span><i /></span><span>Solar <strong>Suryaghar</strong></span></a>
        <p>Rooftop solar guidance for homes and businesses in West Bengal.</p>
        <span>© {new Date().getFullYear()} Solar Suryaghar</span>
      </div>
    </footer>
  );
}

function FormField({ label, children, hint, className = "" }) {
  return <label className={`field ${className}`}><span className="field-label">{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function Consent({ required = true }) {
  return (
    <label className="consent">
      <input type="checkbox" name="consent" required={required} />
      <span>I agree to be contacted by Solar Suryaghar about my enquiry. My details will be used only for solar consultation.</span>
    </label>
  );
}

function Feedback({ state }) {
  if (!state?.message) return null;
  return <p className={`feedback ${state.kind}`} role={state.kind === "error" ? "alert" : "status"}>{state.message}</p>;
}

function QuickEnquiry() {
  const [state, setState] = useState({ kind: "", message: "" });
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setState({ kind: "", message: "" });
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    try {
      await postJson("/api/leads", {
        type: "callback",
        details: {
          fullName: values.fullName,
          mobile: values.mobile,
          pincode: values.pincode,
          monthlyBill: Number(values.monthlyBill),
          consent: values.consent === "on"
        }
      });
      form.reset();
      setState({ kind: "success", message: "Thanks! Your request is saved. Our team will be in touch." });
    } catch (error) {
      setState({ kind: "error", message: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="quick-card" aria-labelledby="quick-title">
      <div className="quick-intro">
        <div><p className="eyebrow">FREE CONSULTATION</p><h2 id="quick-title">Start your solar journey</h2><p>Share a few details and our team will call you back.</p></div>
        <span className="verified-badge">✓ No obligation</span>
      </div>
      <form className="quick-form" onSubmit={submit}>
        <FormField label="Full name"><input name="fullName" autoComplete="name" minLength="2" maxLength="100" required placeholder="Your name" /></FormField>
        <FormField label="Mobile number"><input name="mobile" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength="10" autoComplete="tel" required placeholder="10-digit number" /></FormField>
        <FormField label="Pincode"><input name="pincode" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" autoComplete="postal-code" required placeholder="6-digit pincode" /></FormField>
        <FormField label="Monthly electricity bill (₹)"><input name="monthlyBill" type="number" min="500" max="5000000" required placeholder="e.g. 3,500" /></FormField>
        <button className="button button-green" disabled={busy}>{busy ? "Sending…" : "Request a callback"} <span aria-hidden="true">→</span></button>
        <div className="quick-consent"><Consent /></div>
      </form>
      <Feedback state={state} />
    </section>
  );
}

function Home() {
  const [calc, setCalc] = useState({ monthlyBill: 4000, propertyType: "Residential", roofArea: 500, systemType: "On-Grid Solar" });
  const [estimate, setEstimate] = useState(null);
  const [calcError, setCalcError] = useState("");
  const [calculating, setCalculating] = useState(false);

  async function calculate(event) {
    event.preventDefault();
    setCalculating(true);
    setCalcError("");
    try {
      const result = await postJson("/api/estimate", calc);
      setEstimate(result.estimate);
    } catch (error) {
      setCalcError(error.message);
    } finally {
      setCalculating(false);
    }
  }

  return (
    <main id="home">
      <section className="hero">
        <div className="hero-image" aria-hidden="true" />
        <div className="hero-content">
          <p className="eyebrow eyebrow-light"><span /> ROOFTOP SOLAR · WEST BENGAL</p>
          <h1>Power your home<br />with <em>the sun.</em></h1>
          <p className="hero-copy">Practical solar guidance, transparent estimates, and dependable support — from your first question to installation.</p>
          <div className="hero-actions"><a className="button button-yellow" href="/get-quote">Get your solar estimate <span aria-hidden="true">↗</span></a><a className="text-link light-link" href="#solutions">Explore solutions <span aria-hidden="true">↓</span></a></div>
          <div className="hero-proof"><span>01</span> Local consultation <i /> <span>02</span> Clear recommendations <i /> <span>03</span> End-to-end support</div>
        </div>
        <div className="sun-disc" aria-hidden="true">☀</div>
      </section>

      <div className="page-wrap overlap"><QuickEnquiry /></div>

      <section className="section section-about" id="about">
        <div className="section-copy">
          <p className="eyebrow">SOLAR, MADE SIMPLE</p>
          <h2>Smarter energy starts with a good conversation.</h2>
          <p>Based in Hooghly, West Bengal, Solar Suryaghar helps households and businesses understand rooftop solar with clear advice and a careful site assessment.</p>
          <a className="text-link" href="/contact">Talk to our team <span aria-hidden="true">→</span></a>
        </div>
        <div className="benefit-grid">
          <article className="benefit"><span className="benefit-icon">⌂</span><h3>Designed for your property</h3><p>Recommendations consider your roof, electricity usage, and requirements.</p></article>
          <article className="benefit"><span className="benefit-icon">₹</span><h3>Clear cost estimates</h3><p>Understand indicative costs and savings before arranging an inspection.</p></article>
          <article className="benefit"><span className="benefit-icon">✓</span><h3>Support at each step</h3><p>Get help with site visits, system choices, and installation planning.</p></article>
          <article className="benefit"><span className="benefit-icon">⌁</span><h3>Local team, local context</h3><p>Speak with a team familiar with West Bengal homes and businesses.</p></article>
        </div>
      </section>

      <section className="section calculator-section" id="solutions">
        <div className="calculator-copy"><p className="eyebrow">QUICK ESTIMATE</p><h2>See what solar could look like for you.</h2><p>Adjust your monthly bill and property details for a preliminary estimate. All figures are illustrative and subject to site inspection.</p><a className="text-link" href="/get-quote">Build a detailed quotation <span aria-hidden="true">→</span></a></div>
        <form className="calculator-card" onSubmit={calculate}>
          <FormField label="Average monthly electricity bill (₹)"><input type="number" min="500" max="5000000" value={calc.monthlyBill} onChange={(e) => setCalc({ ...calc, monthlyBill: Number(e.target.value) })} required /></FormField>
          <div className="form-grid">
            <FormField label="Property type"><select value={calc.propertyType} onChange={(e) => setCalc({ ...calc, propertyType: e.target.value })}><option>Residential</option><option>Commercial</option><option>Industrial</option></select></FormField>
            <FormField label="Approx. roof area (sq. ft.)"><input type="number" min="50" max="1000000" value={calc.roofArea} onChange={(e) => setCalc({ ...calc, roofArea: Number(e.target.value) })} required /></FormField>
          </div>
          <button className="button button-green" disabled={calculating}>{calculating ? "Calculating…" : "Calculate estimate"} <span aria-hidden="true">→</span></button>
          {calcError && <p className="feedback error" role="alert">{calcError}</p>}
          {estimate && <div className="estimate-preview" aria-live="polite"><div><span>Recommended system</span><strong>{estimate.capacityKw} kW</strong></div><div><span>Indicative cost</span><strong>{money(estimate.totalCost)}</strong></div><div><span>Estimated monthly savings</span><strong>{money(estimate.monthlySavings)}</strong></div><a href="/get-quote">Get a detailed quote <span aria-hidden="true">↗</span></a></div>}
        </form>
      </section>

      <section className="closing-cta"><p className="eyebrow eyebrow-light">READY WHEN YOU ARE</p><h2>Make your next energy decision with confidence.</h2><a className="button button-yellow" href="/contact">Book a free site visit <span aria-hidden="true">↗</span></a></section>
    </main>
  );
}

function QuotePage() {
  const [estimate, setEstimate] = useState(null);
  const [state, setState] = useState({ kind: "", message: "" });
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);

  async function calculate(event) {
    event.preventDefault();
    setState({ kind: "", message: "" });
    setCalculating(true);
    const form = event.currentTarget.form;
    const values = Object.fromEntries(new FormData(form));
    const payload = {
      propertyType: values.propertyType,
      systemType: values.systemType,
      monthlyBill: Number(values.monthlyBill),
      roofArea: Number(values.roofArea)
    };
    try {
      const result = await postJson("/api/estimate", payload);
      setEstimate(result.estimate);
    } catch (error) {
      setEstimate(null);
      setState({ kind: "error", message: error.message });
    } finally {
      setCalculating(false);
    }
  }

  async function saveQuote(event) {
    event.preventDefault();
    if (!estimate) {
      setState({ kind: "error", message: "Calculate your estimate before submitting the quotation." });
      return;
    }
    setSaving(true);
    setState({ kind: "", message: "" });
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const details = {
      fullName: values.fullName,
      mobile: values.mobile,
      email: values.email,
      whatsapp: values.whatsapp,
      propertyType: values.propertyType,
      ownership: values.ownership,
      state: values.state,
      district: values.district,
      pincode: values.pincode,
      address: values.address,
      monthlyBill: Number(values.monthlyBill),
      monthlyConsumptionKwh: values.monthlyConsumptionKwh ? Number(values.monthlyConsumptionKwh) : "",
      connectionType: values.connectionType,
      roofType: values.roofType,
      roofArea: Number(values.roofArea),
      buildingHeight: values.buildingHeight,
      shading: values.shading,
      systemType: values.systemType,
      contactMethod: values.contactMethod,
      consent: values.consent === "on"
    };
    try {
      await postJson("/api/quotes", { details, estimate });
      setState({ kind: "success", message: "Your quotation details are saved. Our team will contact you shortly." });
    } catch (error) {
      setState({ kind: "error", message: error.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="subpage">
      <section className="page-banner"><div className="page-wrap"><p className="eyebrow eyebrow-light">PERSONALIZED SOLAR GUIDANCE</p><h1>Your preliminary solar quotation</h1><p>Tell us about your property and energy use. We’ll prepare an illustrative estimate for discussion.</p></div></section>
      <div className="page-wrap form-page">
        <form className="details-form" onSubmit={saveQuote} onChange={(event) => {
          if (event.target.name !== "consent") {
            if (estimate) setEstimate(null);
            if (state.kind === "success") setState({ kind: "", message: "" });
          }
        }}>
          <section className="form-section">
            <div className="form-section-heading"><span>01</span><div><h2>Property details</h2><p>Where would you like to install solar?</p></div></div>
            <div className="form-grid">
              <FormField label="Property type"><select name="propertyType"><option>Residential</option><option>Commercial</option><option>Industrial</option></select></FormField>
              <FormField label="Property ownership"><select name="ownership"><option>Owned</option><option>Rented</option><option>Other</option></select></FormField>
              <FormField label="State"><input name="state" defaultValue="West Bengal" minLength="2" maxLength="100" required /></FormField>
              <FormField label="District"><input name="district" placeholder="e.g. Hooghly" minLength="2" maxLength="100" required /></FormField>
              <FormField label="Pincode"><input name="pincode" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" required placeholder="6-digit pincode" /></FormField>
              <FormField label="Complete property address"><input name="address" minLength="4" maxLength="300" required placeholder="House, street, locality" /></FormField>
            </div>
          </section>
          <section className="form-section">
            <div className="form-section-heading"><span>02</span><div><h2>Electricity and rooftop</h2><p>These details help us size your preliminary estimate.</p></div></div>
            <div className="form-grid">
              <FormField label="Average monthly bill (₹)"><input name="monthlyBill" type="number" min="500" max="5000000" required placeholder="e.g. 4,500" /></FormField>
              <FormField label="Monthly consumption (kWh)" hint="Optional — check your latest electricity bill."><input name="monthlyConsumptionKwh" type="number" min="0" max="1000000" placeholder="e.g. 520" /></FormField>
              <FormField label="Electricity connection"><select name="connectionType"><option>Domestic</option><option>Commercial</option><option>Industrial</option><option>Other</option></select></FormField>
              <FormField label="Rooftop type"><select name="roofType"><option>RCC / Concrete</option><option>Metal Sheet</option><option>Tile Roof</option><option>Ground Mount</option><option>Other</option><option>Not Sure</option></select></FormField>
              <FormField label="Available roof area (sq. ft.)"><input name="roofArea" type="number" min="50" max="1000000" required placeholder="e.g. 500" /></FormField>
              <FormField label="Building height"><select name="buildingHeight"><option>Single Floor</option><option>Two Floors</option><option>Three Floors</option><option>More Than Three Floors</option><option>Not Sure</option></select></FormField>
              <FormField label="Roof shading"><select name="shading"><option>Mostly Sunlight</option><option>Partial Shade</option><option>Heavy Shade</option><option>Not Sure</option></select></FormField>
              <FormField label="Solar system preference"><select name="systemType"><option>On-Grid Solar</option><option>Off-Grid Solar</option><option>Hybrid Solar</option><option>Not Sure / Need Guidance</option></select></FormField>
            </div>
          </section>
          <section className="form-section">
            <div className="form-section-heading"><span>03</span><div><h2>Your contact details</h2><p>We’ll use these details only to discuss your solar enquiry.</p></div></div>
            <div className="form-grid">
              <FormField label="Full name"><input name="fullName" autoComplete="name" minLength="2" maxLength="100" required /></FormField>
              <FormField label="Mobile number"><input name="mobile" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength="10" autoComplete="tel" required /></FormField>
              <FormField label="Email address"><input name="email" type="email" maxLength="254" autoComplete="email" required /></FormField>
              <FormField label="WhatsApp number" hint="Optional if same as mobile."><input name="whatsapp" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength="10" /></FormField>
              <FormField label="Preferred contact method"><select name="contactMethod"><option>Phone</option><option>WhatsApp</option><option>Email</option></select></FormField>
            </div>
          </section>
          <div className="estimate-action">
            <button type="button" className="button button-outline" onClick={(event) => calculate(event)} disabled={calculating}>{calculating ? "Calculating…" : "Calculate my estimate"} <span aria-hidden="true">↗</span></button>
            <p>Estimate is illustrative only; final design, cost, savings, and subsidy eligibility depend on site inspection and current scheme rules.</p>
          </div>
          {estimate && <div className="quote-result" aria-live="polite"><div className="result-heading"><span className="eyebrow">YOUR ILLUSTRATIVE ESTIMATE</span><span className="estimate-chip">Preliminary only</span></div><div className="result-grid"><div><span>Recommended capacity</span><strong>{estimate.capacityKw} kW</strong></div><div><span>Indicative system cost</span><strong>{money(estimate.totalCost)}</strong></div><div><span>Monthly generation</span><strong>{estimate.monthlyGenerationKwh.toLocaleString("en-IN")} kWh</strong></div><div><span>Estimated monthly savings</span><strong>{money(estimate.monthlySavings)}</strong></div><div><span>Estimated annual savings</span><strong>{money(estimate.annualSavings)}</strong></div><div><span>Indicative payback</span><strong>{estimate.paybackYears} years</strong></div></div><button className="button button-green" onClick={(event) => { event.preventDefault(); event.currentTarget.form.requestSubmit(); }} disabled={saving || state.kind === "success"}>{saving ? "Saving…" : state.kind === "success" ? "Quotation saved" : "Save quotation & request a callback"} <span aria-hidden="true">→</span></button></div>}
          <Consent />
          <Feedback state={state} />
          {state.kind === "success" && <button className="text-link reset-link" type="button" onClick={() => { setEstimate(null); setState({ kind: "", message: "" }); }}>Start another quotation</button>}
        </form>
        <aside className="form-aside"><div className="aside-icon">☀</div><h2>Good to know</h2><p>Your roof’s orientation, shading, electricity tariff, and local rules can affect system design and savings.</p><ul><li>Free preliminary estimate</li><li>No obligation to proceed</li><li>Final quote after a site assessment</li></ul></aside>
      </div>
    </main>
  );
}

function ContactPage() {
  const [state, setState] = useState({ kind: "", message: "" });
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setState({ kind: "", message: "" });
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const details = {
      fullName: values.fullName,
      mobile: values.mobile,
      email: values.email,
      customerType: values.customerType,
      pincode: values.pincode,
      address: values.address,
      district: values.district,
      state: values.state,
      monthlyBill: Number(values.monthlyBill),
      monthlyConsumptionKwh: values.monthlyConsumptionKwh ? Number(values.monthlyConsumptionKwh) : "",
      roofType: values.roofType,
      roofArea: values.roofArea ? Number(values.roofArea) : "",
      preferredVisitDate: values.preferredVisitDate,
      preferredContactTime: values.preferredContactTime,
      message: values.message,
      consent: values.consent === "on"
    };
    try {
      await postJson("/api/leads", { type: "site_visit", details });
      form.reset();
      setState({ kind: "success", message: "Your site visit request is saved. Our team will contact you to confirm a suitable time." });
    } catch (error) {
      setState({ kind: "error", message: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="subpage">
      <section className="page-banner"><div className="page-wrap"><p className="eyebrow eyebrow-light">LET’S TALK SOLAR</p><h1>Book a free site visit</h1><p>Share your details and preferred visit date. Our local team will follow up to confirm.</p></div></section>
      <div className="page-wrap contact-layout">
        <form className="details-form contact-form" onSubmit={submit}>
          <section className="form-section">
            <div className="form-section-heading"><span>01</span><div><h2>About you and your property</h2><p>Fields marked required help us prepare for your consultation.</p></div></div>
            <div className="form-grid">
              <FormField label="Full name"><input name="fullName" autoComplete="name" minLength="2" maxLength="100" required /></FormField>
              <FormField label="Mobile number"><input name="mobile" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength="10" autoComplete="tel" required /></FormField>
              <FormField label="Email address"><input name="email" type="email" maxLength="254" autoComplete="email" required /></FormField>
              <FormField label="Customer type"><select name="customerType"><option>Residential</option><option>Commercial</option><option>Industrial</option></select></FormField>
              <FormField label="Pincode"><input name="pincode" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" required /></FormField>
              <FormField label="City / district"><input name="district" minLength="2" maxLength="100" required /></FormField>
              <FormField label="State"><input name="state" defaultValue="West Bengal" minLength="2" maxLength="100" required /></FormField>
              <FormField label="Property address"><input name="address" minLength="4" maxLength="300" required /></FormField>
              <FormField label="Average monthly electricity bill (₹)"><input name="monthlyBill" type="number" min="500" max="5000000" required /></FormField>
              <FormField label="Monthly consumption (kWh)" hint="Optional"><input name="monthlyConsumptionKwh" type="number" min="0" max="1000000" /></FormField>
              <FormField label="Roof type"><select name="roofType"><option>Concrete / RCC</option><option>Metal Sheet</option><option>Tile Roof</option><option>Other</option><option>Not Sure</option></select></FormField>
              <FormField label="Available roof area (sq. ft.)" hint="Optional"><input name="roofArea" type="number" min="0" max="1000000" /></FormField>
            </div>
          </section>
          <section className="form-section">
            <div className="form-section-heading"><span>02</span><div><h2>Site visit preference</h2><p>We’ll get in touch if your first choice is unavailable.</p></div></div>
            <div className="form-grid">
              <FormField label="Preferred visit date"><input name="preferredVisitDate" type="date" min={today} required /></FormField>
              <FormField label="Preferred contact time"><select name="preferredContactTime"><option>Morning (9 AM - 12 PM)</option><option>Afternoon (12 PM - 4 PM)</option><option>Evening (4 PM - 7 PM)</option></select></FormField>
              <FormField label="Additional requirements" hint="Optional — roof access notes, backup needs, or questions." className="span-two"><textarea name="message" rows="4" maxLength="2000" /></FormField>
            </div>
          </section>
          <Consent />
          <button className="button button-green" disabled={busy}>{busy ? "Submitting…" : "Submit enquiry & book consultation"} <span aria-hidden="true">→</span></button>
          <Feedback state={state} />
        </form>
        <aside className="contact-aside"><p className="eyebrow">YOUR LOCAL SOLAR TEAM</p><h2>Plan with confidence.</h2><p>A site visit helps us understand your roof, meter, and energy needs before recommending a system.</p><div className="aside-divider" /><p><strong>Gazipur, Malia, Haripal, Hooghly – 712405, West Bengal, India</strong></p><p>Have a recent electricity bill handy? It can help us make your consultation more useful.</p><a className="text-link" href="/get-quote">Get a preliminary estimate <span aria-hidden="true">→</span></a></aside>
      </div>
    </main>
  );
}

export default function App() {
  const page = usePage();
  if (page === "admin") return <Admin />;
  return (
    <>
      <Header page={page} />
      {page === "quote" ? <QuotePage /> : page === "contact" ? <ContactPage /> : <Home />}
      <Footer />
    </>
  );
}
