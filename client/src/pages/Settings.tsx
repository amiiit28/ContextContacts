import { Link } from "react-router-dom";

export default function Settings() {
  return <main className="app-shell">
    <Link to="/" className="back-link">← All contacts</Link>
    <section className="editor-card">
      <p className="eyebrow">NOTIFICATIONS</p>
      <h1>Settings</h1>
      <label>Timezone<input defaultValue={Intl.DateTimeFormat().resolvedOptions().timeZone} /></label>
      <label>Default follow-up delay<select defaultValue="3"><option value="1">1 day</option><option value="3">3 days</option><option value="7">1 week</option></select></label>
      <p className="muted">Follow-ups are nudged once. Use snooze to move a reminder.</p>
    </section>
  </main>;
}
