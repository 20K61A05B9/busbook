// #setup-and-helpers
import { useEffect, useMemo, useState } from "react";

/* ---------------- helpers ---------------- */

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch("/api" + path, {
    method,
    credentials: "include", // sends the HttpOnly cookie
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong.");
  return data;
}

const CITIES = ["Hyderabad", "Bengaluru", "Chennai", "Vijayawada", "Visakhapatnam", "Mumbai", "Pune", "Coimbatore"];
const time = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
const day = (d) => new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const money = (n) => "₹" + Number(n).toLocaleString("en-IN");
const duration = (a, b) => {
  const m = Math.round((new Date(b) - new Date(a)) / 60000);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
};
const toInputDate = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/* ---------------- #app-shell ---------------- */

export default function App() {
  const [route, setRoute] = useState(window.location.hash);
  const [user, setUser] = useState(undefined); // undefined = checking, null = signed out

  useEffect(() => {
    const on = () => setRoute(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    api("/auth/me").then(setUser).catch(() => setUser(null));
  }, []);

  const logout = async () => {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
    window.location.hash = "#/";
  };

  const isAdmin = route.startsWith("#/admin");
  const isBookings = route.startsWith("#/bookings");

  let page;
  if (isAdmin) page = <Admin />;
  else if (user === undefined) page = <main className="center"><p className="notice">Loading…</p></main>;
  else if (!user) page = <AuthPage onDone={setUser} />; // sign in or sign up before anything else
  else if (isBookings) page = <MyBookings />;
  else page = <Home user={user} onExpired={() => setUser(null)} />;

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#/">
          <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
            <rect x="3" y="6" width="26" height="17" rx="4" fill="#FFC21A" />
            <rect x="6" y="9" width="8" height="6" rx="1.5" fill="#0B2545" />
            <rect x="16" y="9" width="8" height="6" rx="1.5" fill="#0B2545" />
            <circle cx="10" cy="25" r="3" fill="#0B2545" />
            <circle cx="22" cy="25" r="3" fill="#0B2545" />
          </svg>
          BusBook
        </a>
        <nav>
          {user && <a href="#/" className={!isAdmin && !isBookings ? "active" : ""}>Find buses</a>}
          {user && <a href="#/bookings" className={isBookings ? "active" : ""}>My bookings</a>}
          <a href="#/admin" className={isAdmin ? "active" : ""}>Admin</a>
          {user && (
            <span className="userchip">
              <span className="avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
              <span className="uname">{user.name.split(" ")[0]}</span>
              <button className="signout" onClick={logout}>Sign out</button>
            </span>
          )}
        </nav>
      </header>

      {page}
      <footer className="footer">BusBook · Seats you pick, fares you see up front.</footer>
    </>
  );
}

// #auth-page
function AuthPage({ onDone }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const switchMode = (m) => { setMode(m); setError(""); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = mode === "login" ? { email: form.email, password: form.password } : form;
      onDone(await api("/auth/" + mode, { method: "POST", body }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="gate">
      <div className="gate-copy">
        <h1>Sign in to find your bus.</h1>
        <p>Create a free account to search routes, pick your exact seat and keep every ticket in one place.</p>
      </div>

      <div className="gate-card">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => switchMode("login")}>Sign in</button>
          <button role="tab" aria-selected={mode === "register"} className={mode === "register" ? "on" : ""} onClick={() => switchMode("register")}>Sign up</button>
        </div>

        <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>

        <form onSubmit={submit} className="auth-form">
          {mode === "register" && (
            <label>Full name<input required value={form.name} onChange={set("name")} autoComplete="name" /></label>
          )}
          <label>Email<input type="email" required value={form.email} onChange={set("email")} autoComplete="email" /></label>
          <label>
            Password
            <input type="password" required minLength={mode === "register" ? 6 : undefined} value={form.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          </label>
          {mode === "register" && <p className="muted">Use at least 6 characters.</p>}
          {error && <p className="notice error">{error}</p>}
          <button className="btn primary wide" disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <p className="switch muted">
          {mode === "login" ? "New to BusBook? " : "Already have an account? "}
          <button type="button" className="link" onClick={() => switchMode(mode === "login" ? "register" : "login")}>
            {mode === "login" ? "Sign up" : "Sign in"}
          </button>
        </p>
      </div>
      <div className="road" aria-hidden="true"><span /></div>
    </main>
  );
}

// #my-bookings
function MyBookings() {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/bookings/mine").then(setList).catch((e) => setError(e.message));
  }, []);

  return (
    <main className="results">
      <div className="results-head"><h2>My bookings</h2>{list && <span className="count">{list.length}</span>}</div>
      {error && <p className="notice error">{error}</p>}
      {!list && !error && <p className="notice">Loading your tickets…</p>}
      {list && list.length === 0 && (
        <p className="notice">You have no bookings yet. <a href="#/">Find a bus</a> and pick a seat.</p>
      )}
      <div className="bus-list">
        {list?.map((b) => (
          <article className="mybooking" key={b._id}>
            <div>
              <h3>{b.bus ? `${b.bus.from} → ${b.bus.to}` : "Bus removed"}</h3>
              <p className="muted">{b.bus ? `${b.bus.name} · ${day(b.departure)}, ${time(b.departure)}` : "This trip is no longer listed."}</p>
            </div>
            <div><span className="muted">Seats</span><strong>{b.seats.join(", ")}</strong></div>
            <div><span className="muted">Paid</span><strong>{money(b.amount)}</strong></div>
            <div><span className="muted">Reference</span><strong className="ref">{b.reference}</strong></div>
          </article>
        ))}
      </div>
    </main>
  );
}

/* ---------------- #customer-side ---------------- */

function Home({ user, onExpired }) {
  const [form, setForm] = useState({ from: "", to: "", date: "" });
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [ticket, setTicket] = useState(null);

  const search = async (e) => {
    e?.preventDefault();
    setLoading(true);
    setError("");
    try {
      const q = new URLSearchParams(Object.entries(form).filter(([, v]) => v)).toString();
      setBuses(await api("/buses" + (q ? "?" + q : "")));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { search(); }, []); // eslint-disable-line

  const swap = () => setForm((f) => ({ ...f, from: f.to, to: f.from }));

  return (
    <main>
      <section className="hero">
        <div className="hero-copy">
          <h1>See the bus. Pick your seat. Done.</h1>
          <p>Choose the exact seat you want on the route you want, with the fare shown before you commit.</p>
        </div>

        <form className="search" onSubmit={search}>
          <label>
            From
            <input list="cities" value={form.from} placeholder="Hyderabad" onChange={(e) => setForm({ ...form, from: e.target.value })} />
          </label>
          <button type="button" className="swap" onClick={swap} aria-label="Swap from and to">⇄</button>
          <label>
            To
            <input list="cities" value={form.to} placeholder="Bengaluru" onChange={(e) => setForm({ ...form, to: e.target.value })} />
          </label>
          <label>
            Travel date
            <input type="date" min={toInputDate(new Date())} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
          <button className="btn primary" type="submit">Find buses</button>
          <datalist id="cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
        </form>

        <div className="road" aria-hidden="true"><span /></div>
      </section>

      <section className="results">
        <div className="results-head">
          <h2>{form.from || form.to ? `${form.from || "Anywhere"} to ${form.to || "anywhere"}` : "Upcoming departures"}</h2>
          {!loading && <span className="count">{buses.length} {buses.length === 1 ? "bus" : "buses"}</span>}
        </div>

        {error && <p className="notice error">{error}</p>}
        {loading && <p className="notice">Looking for buses…</p>}
        {!loading && !error && buses.length === 0 && (
          <p className="notice">No buses on that route and date. Try another date or clear the filters.</p>
        )}

        <div className="bus-list">
          {buses.map((b) => {
            const left = b.totalSeats - b.bookedSeats.length;
            return (
              <article className="bus" key={b._id}>
                <div className="bus-main">
                  <h3>{b.name}</h3>
                  <p className="muted">{b.type}</p>
                </div>
                <div className="bus-times">
                  <div>
                    <strong>{time(b.departure)}</strong>
                    <span>{b.from} · {day(b.departure)}</span>
                  </div>
                  <div className="trip">
                    <i />
                    <small>{duration(b.departure, b.arrival)}</small>
                  </div>
                  <div>
                    <strong>{time(b.arrival)}</strong>
                    <span>{b.to}</span>
                  </div>
                </div>
                <div className="bus-buy">
                  <strong className="price">{money(b.price)}</strong>
                  <span className={left <= 8 ? "left low" : "left"}>{left === 0 ? "Sold out" : `${left} seats left`}</span>
                  <button className="btn primary" disabled={left === 0} onClick={() => setSelected(b)}>Choose seats</button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {selected && (
        <SeatPicker
          bus={selected}
          user={user}
          onExpired={onExpired}
          onClose={() => setSelected(null)}
          onBooked={(t) => { setSelected(null); setTicket(t); search(); }}
        />
      )}
      {ticket && <Ticket ticket={ticket} onClose={() => setTicket(null)} />}
    </main>
  );
}

// #seat-picker-modal
function SeatPicker({ bus: initial, user, onExpired, onClose, onBooked }) {
  const [bus, setBus] = useState(initial);
  const [picked, setPicked] = useState([]);
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const seats = useMemo(() => Array.from({ length: bus.totalSeats }, (_, i) => i + 1), [bus.totalSeats]);
  const toggle = (n) => {
    setError("");
    setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : p.length >= 6 ? p : [...p, n]));
  };

  const book = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const t = await api("/bookings", { method: "POST", body: { busId: bus._id, seats: picked, name, phone } });
      onBooked({ ...t, bus });
    } catch (err) {
      if (/sign in/i.test(err.message)) return onExpired(); // session ended: back to the sign-in page
      setError(err.message);
      // refresh seat availability if someone else took a seat
      try { const fresh = await api("/buses/" + bus._id); setBus(fresh); setPicked((p) => p.filter((s) => !fresh.bookedSeats.includes(s))); } catch {}
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal seat-modal" role="dialog" aria-modal="true" aria-label="Choose seats" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <div className="seat-layout">
          <div>
            <h3>{bus.from} to {bus.to}</h3>
            <p className="muted">{bus.name} · {day(bus.departure)}, {time(bus.departure)}</p>

            <div className="deck">
              <div className="driver" aria-hidden="true">
                <svg width="34" height="34" viewBox="0 0 34 34"><circle cx="17" cy="17" r="13" fill="none" stroke="#0B2545" strokeWidth="3" /><circle cx="17" cy="17" r="3" fill="#0B2545" /><path d="M17 17 4 17M17 17l9 9M17 17l9-9" stroke="#0B2545" strokeWidth="3" /></svg>
                <span>Driver</span>
              </div>
              <div className="seats">
                {seats.map((n) => {
                  const booked = bus.bookedSeats.includes(n);
                  const on = picked.includes(n);
                  return (
                    <button
                      key={n}
                      type="button"
                      disabled={booked}
                      aria-pressed={on}
                      aria-label={`Seat ${n}${booked ? ", taken" : ""}`}
                      className={"seat" + (booked ? " taken" : "") + (on ? " on" : "") + (n % 4 === 2 ? " before-aisle" : "")}
                      onClick={() => toggle(n)}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="legend">
              <span><i className="seat mini" /> Free</span>
              <span><i className="seat mini on" /> Yours</span>
              <span><i className="seat mini taken" /> Taken</span>
            </div>
          </div>

          <form className="summary" onSubmit={book}>
            <h4>Your booking</h4>
            <p className="muted">{picked.length ? `Seats ${[...picked].sort((a, b) => a - b).join(", ")}` : "Tap a seat to select it. Up to 6 seats."}</p>
            <label>Passenger name<input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
            <label>Phone number<input required inputMode="numeric" maxLength={10} pattern="\d{10}" title="Enter 10 digits" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} autoComplete="tel" /></label>
            <div className="total">
              <span>{picked.length} × {money(bus.price)}</span>
              <strong>{money(picked.length * bus.price)}</strong>
            </div>
            {error && <p className="notice error">{error}</p>}
            <button className="btn primary wide" disabled={!picked.length || busy}>{busy ? "Booking…" : "Confirm booking"}</button>
          </form>
        </div>
      </div>
    </div>
  );
}

// #ticket-modal
function Ticket({ ticket, onClose }) {
  const b = ticket.bus;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal ticket" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="ticket-top">
          <p>Booking confirmed</p>
          <h3>{b.from} → {b.to}</h3>
        </div>
        <div className="ticket-body">
          <dl>
            <div><dt>Passenger</dt><dd>{ticket.name}</dd></div>
            <div><dt>Seats</dt><dd>{ticket.seats.join(", ")}</dd></div>
            <div><dt>Departs</dt><dd>{day(b.departure)}, {time(b.departure)}</dd></div>
            <div><dt>Bus</dt><dd>{b.name}</dd></div>
            <div><dt>Paid</dt><dd>{money(ticket.amount)}</dd></div>
            <div><dt>Reference</dt><dd className="ref">{ticket.reference}</dd></div>
          </dl>
          <button className="btn primary wide" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- #admin-side ---------------- */

function Admin() {
  const [admin, setAdmin] = useState(undefined); // undefined = checking

  useEffect(() => {
    api("/admin/me").then((a) => setAdmin(a)).catch(() => setAdmin(null));
  }, []);

  if (admin === undefined) return <main className="center"><p className="notice">Checking your session…</p></main>;
  if (!admin) return <Login onLogin={setAdmin} />;
  return <Dashboard admin={admin} onLogout={() => setAdmin(null)} />;
}

// #admin-login
function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      onLogin(await api("/admin/login", { method: "POST", body: { email, password } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="center">
      <form className="login" onSubmit={submit}>
        <h2>Admin sign in</h2>
        <p className="muted">Manage buses and see every booking.</p>
        <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></label>
        <label>Password<input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></label>
        {error && <p className="notice error">{error}</p>}
        <button className="btn primary wide" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}

// #admin-dashboard
function Dashboard({ admin, onLogout }) {
  const [buses, setBuses] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", from: "", to: "", departure: "", arrival: "", price: "", type: "AC Sleeper" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [b, k] = await Promise.all([api("/admin/buses"), api("/admin/bookings")]);
      setBuses(b);
      setBookings(k);
    } catch (err) {
      if (/log in/i.test(err.message)) onLogout(); // token invalid or expired → Access Denied
      setError(err.message);
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const logout = async () => { await api("/admin/logout", { method: "POST" }); onLogout(); };

  const add = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api("/admin/buses", { method: "POST", body: { ...form, price: Number(form.price) } });
      setForm({ name: "", from: "", to: "", departure: "", arrival: "", price: "", type: "AC Sleeper" });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (b) => {
    if (!window.confirm(`Delete ${b.name} (${b.from} to ${b.to}) and its bookings?`)) return;
    await api("/admin/buses/" + b._id, { method: "DELETE" });
    load();
  };

  const revenue = bookings.reduce((s, b) => s + b.amount, 0);
  const seatsSold = bookings.reduce((s, b) => s + b.seats.length, 0);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <main className="dash">
      <div className="dash-head">
        <div>
          <h2>Dashboard</h2>
          <p className="muted">Signed in as {admin.email}</p>
        </div>
        <button className="btn ghost" onClick={logout}>Sign out</button>
      </div>

      <div className="stats">
        <div><strong>{buses.length}</strong><span>Buses listed</span></div>
        <div><strong>{bookings.length}</strong><span>Bookings</span></div>
        <div><strong>{seatsSold}</strong><span>Seats sold</span></div>
        <div className="hot"><strong>{money(revenue)}</strong><span>Revenue</span></div>
      </div>

      {error && <p className="notice error">{error}</p>}

      <div className="dash-grid">
        <form className="panel" onSubmit={add}>
          <h3>Add a bus</h3>
          <label>Operator<input required value={form.name} onChange={set("name")} /></label>
          <div className="two">
            <label>From<input required list="cities2" value={form.from} onChange={set("from")} /></label>
            <label>To<input required list="cities2" value={form.to} onChange={set("to")} /></label>
          </div>
          <label>Departure<input type="datetime-local" required value={form.departure} onChange={set("departure")} /></label>
          <label>Arrival<input type="datetime-local" required value={form.arrival} onChange={set("arrival")} /></label>
          <div className="two">
            <label>Fare (₹)<input type="number" min="0" required value={form.price} onChange={set("price")} /></label>
            <label>Type
              <select value={form.type} onChange={set("type")}>
                <option>AC Sleeper</option><option>AC Seater</option><option>Volvo Multi-Axle</option><option>Non-AC Seater</option>
              </select>
            </label>
          </div>
          <datalist id="cities2">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
          <button className="btn primary wide" disabled={saving}>{saving ? "Adding…" : "Add bus"}</button>
        </form>

        <div className="panel">
          <h3>Latest bookings</h3>
          {bookings.length === 0 ? <p className="muted">No bookings yet. They appear here as soon as someone books.</p> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Ref</th><th>Passenger</th><th>Route</th><th>Seats</th><th>Paid</th></tr></thead>
                <tbody>
                  {bookings.slice(0, 12).map((b) => (
                    <tr key={b._id}>
                      <td className="ref">{b.reference}</td>
                      <td>{b.name}<small>{b.phone}</small></td>
                      <td>{b.bus ? `${b.bus.from} → ${b.bus.to}` : "Removed"}</td>
                      <td>{b.seats.join(", ")}</td>
                      <td>{money(b.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="panel">
        <h3>All buses</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Operator</th><th>Route</th><th>Departs</th><th>Fare</th><th>Filled</th><th /></tr></thead>
            <tbody>
              {buses.map((b) => (
                <tr key={b._id}>
                  <td>{b.name}<small>{b.type}</small></td>
                  <td>{b.from} → {b.to}</td>
                  <td>{day(b.departure)}, {time(b.departure)}</td>
                  <td>{money(b.price)}</td>
                  <td>{b.bookedSeats.length}/{b.totalSeats}</td>
                  <td><button className="link danger" onClick={() => remove(b)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}