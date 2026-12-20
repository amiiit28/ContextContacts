import { FormEvent, createContext, useContext, useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { api, Contact, ContactInput, getToken, setToken, User, Interaction, FollowUpItem, InteractionHistoryItem } from "./api";
import VoiceRecorder from "./VoiceRecorder";
import Settings from "./pages/Settings";
import { retryQueuedVoice } from "./voiceQueue";

interface AuthContextValue {
  user: User | null;
  signIn: (user: User, token: string) => void;
  signOut: () => void;
}
const AuthContext = createContext<AuthContextValue | null>(null);
const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("Auth context unavailable");
  return context;
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(Boolean(getToken()));
  useEffect(() => {
    if (!getToken()) return;
    api.me().then(setUser).catch(() => setToken(null)).finally(() => setChecking(false));
  }, []);
  useEffect(() => {
    const retry = () => { void retryQueuedVoice(); };
    retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);
  const value = {
    user,
    signIn: (nextUser: User, token: string) => { setToken(token); setUser(nextUser); },
    signOut: () => { setToken(null); setUser(null); }
  };
  if (checking) return <main className="loading">Loading your contacts…</main>;
  return (
    <AuthContext.Provider value={value}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <AuthPage mode="login" />} />
        <Route path="/register" element={user ? <Navigate to="/" /> : <AuthPage mode="register" />} />
        <Route path="/" element={<Protected><ContactList /></Protected>} />
        <Route path="/history" element={<Protected><HistoryPage /></Protected>} />
        <Route path="/contacts/new" element={<Protected><ContactEditor /></Protected>} />
        <Route path="/contacts/:id" element={<Protected><ContactDetail /></Protected>} />
        <Route path="/contacts/:id/edit" element={<Protected><ContactEditor /></Protected>} />
        <Route path="/settings" element={<Protected><Settings /></Protected>} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </AuthContext.Provider>
  );
}

function Protected({ children }: { children: React.ReactNode }) {
  return useAuth().user ? <>{children}</> : <Navigate to="/login" replace />;
}

function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const data = new FormData(event.currentTarget);
    try {
      const result = mode === "register"
        ? await api.register({ name: String(data.get("name")), email: String(data.get("email")), password: String(data.get("password")) })
        : await api.login({ email: String(data.get("email")), password: String(data.get("password")) });
      signIn(result.user, result.token); navigate("/");
    } catch (issue) { setError(issue instanceof Error ? issue.message : "Could not sign in"); }
    finally { setBusy(false); }
  }
  return (
    <main className="auth-page">
      <Link to="/" className="brand"><span className="brand-mark">c</span> ContextContacts</Link>
      <section className="auth-card">
        <p className="eyebrow">YOUR PEOPLE, IN CONTEXT</p>
        <h1>{mode === "register" ? "Make room for good connections." : "Welcome back."}</h1>
        <p className="muted">{mode === "register" ? "A simple space to remember the people you meet." : "Pick up where you left off."}</p>
        <form onSubmit={submit} className="stack">
          {mode === "register" && <label>Your name<input name="name" autoComplete="name" required maxLength={100} /></label>}
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={mode === "register" ? 8 : undefined} required /></label>
          {error && <p className="error">{error}</p>}
          <button className="button primary" disabled={busy}>{busy ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"}</button>
        </form>
        <p className="switch-auth">{mode === "register" ? "Already have an account?" : "New to ContextContacts?"}{" "}
          <Link to={mode === "register" ? "/login" : "/register"}>{mode === "register" ? "Sign in" : "Create account"}</Link>
        </p>
      </section>
    </main>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  return <div className="app-shell">
    <header className="topbar">
      <Link to="/" className="brand"><span className="brand-mark">c</span> ContextContacts</Link>
      <div className="user-area"><span className="avatar">{user?.name.slice(0, 1).toUpperCase()}</span><button className="link-button" onClick={signOut}>Sign out</button></div>
    </header>
    <main className="content">{children}</main>
    <footer>Good relationships start with remembering.</footer>
  </div>;
}

function ContactList() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [followups, setFollowups] = useState<FollowUpItem[]>([]);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const load = () => api.contacts().then(setContacts).catch((issue) => setError(issue.message)).finally(() => setLoading(false));
  useEffect(() => {
    void load();
    api.followups("pending", "upcoming")
      .then(setFollowups)
      .catch((issue) => setError(issue instanceof Error ? issue.message : "Could not load upcoming events"));
  }, []);
  async function quickAdd(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    try {
      const contact = await api.createContact({ name: name.trim() });
      setContacts((existing) => [...existing, contact].sort((a, b) => a.name.localeCompare(b.name)));
      setName(""); setError("");
    } catch (issue) { setError(issue instanceof Error ? issue.message : "Could not add contact"); }
  }
  return <Shell>
    {followups.length > 0 && <section className="upcoming-section">
      <div className="upcoming-heading"><div><p className="eyebrow">COMING UP</p><h2>Events &amp; reminders</h2></div></div>
      <div className="upcoming-list">{followups.slice(0, 5).map((item) =>
        <Link className="upcoming-item" key={item._id} to={`/contacts/${item.contactId._id}`}>
          <span className="upcoming-copy"><strong>{item.title}</strong><small>{item.contactId.name}</small></span>
          <time dateTime={item.dueAt}>{new Date(item.dueAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</time>
        </Link>
      )}</div>
    </section>}
    <div className="page-heading"><div><p className="eyebrow">YOUR CIRCLE</p><h1>People worth remembering</h1><p className="muted">Keep the little details that make a connection matter.</p></div><div className="page-heading-actions"><Link className="button ghost" to="/history">Past records</Link><Link className="button primary desktop-add" to="/contacts/new">＋ Add contact</Link></div></div>
    <form className="quick-add" onSubmit={quickAdd}><span className="plus">＋</span><input aria-label="Quick add contact" value={name} onChange={(event) => setName(event.target.value)} placeholder="Quick add a name…" maxLength={120} /><button className="button subtle" disabled={!name.trim()}>Add</button></form>
    {error && <p className="error">{error}</p>}
    {loading ? <p className="muted">Loading contacts…</p> : contacts.length ? <div className="contact-grid">{contacts.map((contact) =>
      <Link className="contact-card" key={contact._id} to={`/contacts/${contact._id}`}>
        <span className="contact-avatar">{contact.name.slice(0, 1).toUpperCase()}</span>
        <span className="contact-summary"><strong>{contact.name}</strong><small>{contact.company || contact.email || contact.phone || "Add a few details"}</small></span><span className="chevron">›</span>
      </Link>
    )}</div> : <div className="empty-state"><span className="empty-icon">✳</span><h2>Your circle starts here</h2><p>Add someone you’d like to remember.</p><Link className="button primary" to="/contacts/new">Add your first contact</Link></div>}
  </Shell>;
}

function HistoryPage() {
  const [items, setItems] = useState<InteractionHistoryItem[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.interactionHistory().then((result) => {
      setItems(result.items);
      setPages(result.pagination.pages);
    }).catch((issue) => {
      setError(issue instanceof Error ? issue.message : "Could not load past records");
    }).finally(() => setLoading(false));
  }, []);

  async function loadMore() {
    const nextPage = page + 1;
    setLoading(true);
    setError("");
    try {
      const result = await api.interactionHistory(nextPage);
      setItems((existing) => [...existing, ...result.items]);
      setPage(nextPage);
      setPages(result.pagination.pages);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not load more records");
    } finally {
      setLoading(false);
    }
  }

  return <Shell>
    <Link to="/" className="back-link">← Home</Link>
    <div className="page-heading"><div><p className="eyebrow">YOUR HISTORY</p><h1>Past records</h1><p className="muted">Saved context stays here, including events whose dates have passed.</p></div></div>
    {error && <p className="error">{error}</p>}
    {items.map((item) => <article className="history-card" key={item._id}>
      <div className="history-card-heading">
        {item.contactId
          ? <Link to={`/contacts/${item.contactId._id}`}><strong>{item.contactId.name}</strong></Link>
          : <strong>Contact unavailable</strong>}
        <div className="history-dates">
          {item.followUpDate && <time dateTime={item.followUpDate}>Event: {new Date(item.followUpDate).toLocaleDateString()}</time>}
          {item.createdAt && <small>Saved {new Date(item.createdAt).toLocaleDateString()}</small>}
        </div>
      </div>
      {item.extracted?.metAt && <p className="muted">Met at {item.extracted.metAt}</p>}
      <p className="history-transcript">{item.transcript}</p>
      {item.extracted?.promises?.length > 0 && <p className="context-promises"><span>Promises:</span> {item.extracted.promises.join("; ")}</p>}
    </article>)}
    {!loading && items.length === 0 && <div className="empty-state"><h2>No saved records yet</h2><p>Saved context and past events will appear here.</p></div>}
    {loading && <p className="muted">Loading records…</p>}
    {!loading && page < pages && <button className="button ghost" onClick={loadMore}>Load older records</button>}
  </Shell>;
}

function ContactDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [contact, setContact] = useState<Contact | null>(null);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [error, setError] = useState("");
  const [transcript, setTranscript] = useState("");
  const [metAt, setMetAt] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [savingContext, setSavingContext] = useState(false);
  useEffect(() => {
    api.contact(id).then(setContact).catch((issue) => setError(issue.message));
    api.interactions(id).then(setInteractions).catch(() => undefined);
  }, [id]);
  async function saveContext(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!transcript.trim()) {
      setError("Enter context before saving.");
      return;
    }
    setSavingContext(true);
    try {
      await api.saveInteraction(id, {
        transcript: transcript.trim(),
        metAt: metAt.trim(),
        followUpDate: followUpDate || undefined
      });
      setTranscript("");
      setMetAt("");
      setFollowUpDate("");
      setError("");
      navigate("/");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not save context");
    } finally {
      setSavingContext(false);
    }
  }
  async function remove() {
    if (!contact || !window.confirm(`Delete ${contact.name}?`)) return;
    try { await api.deleteContact(id); navigate("/"); }
    catch (issue) { setError(issue instanceof Error ? issue.message : "Could not delete contact"); }
  }
  if (!contact) return <Shell>{error ? <div className="error-panel"><p>{error}</p><Link to="/">Back to contacts</Link></div> : <p className="muted">Loading contact…</p>}</Shell>;
  return <Shell>
    <Link to="/" className="back-link">← All contacts</Link>
    <section className="detail-card">
      <div className="detail-heading"><span className="detail-avatar">{contact.name.slice(0, 1).toUpperCase()}</span><div><p className="eyebrow">CONTACT</p><h1>{contact.name}</h1>{contact.company && <p className="muted">{contact.company}</p>}</div></div>
      <div className="context-entry-actions">
        <VoiceRecorder contactId={id} onResult={(result) => {
          setTranscript(result.transcript ?? "");
          setMetAt(result.extracted?.metAt ?? "");
          setFollowUpDate(result.followUpDate ? result.followUpDate.slice(0, 10) : "");
        }} />
      </div>
      <form className="detail-fields context-form" onSubmit={saveContext}>
        <p className="eyebrow">ADD CONTEXT</p>
        <label>What do you want to remember?<textarea rows={5} placeholder="Type what you said or want to remember about this person…" value={transcript} onChange={(event) => setTranscript(event.target.value)} /></label>
        <label>Met at (optional)<input value={metAt} onChange={(event) => setMetAt(event.target.value)} /></label>
        <label>Upcoming event or follow-up date (optional)<input type="date" value={followUpDate} onChange={(event) => setFollowUpDate(event.target.value)} /><small>Leave blank if no date was agreed; no reminder will be scheduled.</small></label>
        <button className="button primary" disabled={savingContext}>{savingContext ? "Saving…" : "Save context"}</button>
      </form>
      <div className="detail-fields">
        {contact.email && <DetailField label="Email" value={contact.email} href={`mailto:${contact.email}`} />}
        {contact.phone && <DetailField label="Phone" value={contact.phone} href={`tel:${contact.phone}`} />}
        {contact.notes && <div className="detail-field"><span>Notes</span><p>{contact.notes}</p></div>}
        {!contact.email && !contact.phone && !contact.notes && interactions.length === 0 && <p className="muted">No extra details yet.</p>}
      </div>
      {interactions.length > 0 && <section className="context-history">
        <p className="eyebrow">SAVED CONTEXT</p>
        {interactions.map((interaction) => <article className="context-entry" key={interaction._id}>
          {interaction.extracted?.metAt && <strong>Met at {interaction.extracted.metAt}</strong>}
          <p>{interaction.transcript}</p>
          {interaction.extracted?.promises?.length > 0 && <p className="context-promises"><span>Promises:</span> {interaction.extracted.promises.join("; ")}</p>}
          {interaction.extracted?.tags?.length > 0 && <p className="context-tags">{interaction.extracted.tags.map((tag) => <span key={tag}>{tag}</span>)}</p>}
        </article>)}
      </section>}
      <div className="actions"><Link to={`/contacts/${id}/edit`} className="button primary">Edit contact</Link><button className="button danger" onClick={remove}>Delete</button></div>
      {error && <p className="error">{error}</p>}
    </section>
  </Shell>;
}

function DetailField({ label, value, href }: { label: string; value: string; href: string }) {
  return <div className="detail-field"><span>{label}</span><a href={href}>{value}</a></div>;
}

function ContactEditor() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [contact, setContact] = useState<Contact | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (id) api.contact(id).then(setContact).catch((issue) => setError(issue.message)); }, [id]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const data = new FormData(event.currentTarget);
    const input: ContactInput = {
      name: String(data.get("name")).trim(),
      email: String(data.get("email")).trim(),
      phone: String(data.get("phone")).trim(),
      company: String(data.get("company")).trim(),
      notes: String(data.get("notes")).trim()
    };
    try {
      const saved = editing ? await api.updateContact(id!, input) : await api.createContact(input);
      navigate(`/contacts/${saved._id}`);
    } catch (issue) { setError(issue instanceof Error ? issue.message : "Could not save contact"); }
    finally { setBusy(false); }
  }
  if (editing && !contact) return <Shell>{error ? <p className="error">{error}</p> : <p className="muted">Loading contact…</p>}</Shell>;
  return <Shell>
    <Link to={editing ? `/contacts/${id}` : "/"} className="back-link">← {editing ? "Contact" : "All contacts"}</Link>
    <section className="editor-card"><p className="eyebrow">{editing ? "UPDATE YOUR NOTES" : "SAVE A NEW CONNECTION"}</p><h1>{editing ? "Edit contact" : "Add a contact"}</h1>
      <form className="stack" onSubmit={submit}>
        <label>Name<input name="name" defaultValue={contact?.name} required maxLength={120} autoFocus /></label>
        <label>Email <span className="optional">Optional</span><input name="email" type="email" defaultValue={contact?.email} maxLength={254} /></label>
        <label>Phone <span className="optional">Optional</span><input name="phone" type="tel" defaultValue={contact?.phone} maxLength={40} /></label>
        <label>Company <span className="optional">Optional</span><input name="company" defaultValue={contact?.company} maxLength={120} /></label>
        <label>Notes <span className="optional">Optional</span><textarea name="notes" rows={4} defaultValue={contact?.notes} maxLength={5000} placeholder="Where did you meet? What would be useful to remember?" /></label>
        {error && <p className="error">{error}</p>}
        <div className="actions"><button className="button primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Save contact"}</button><Link className="button ghost" to={editing ? `/contacts/${id}` : "/"}>Cancel</Link></div>
      </form>
    </section>
  </Shell>;
}
