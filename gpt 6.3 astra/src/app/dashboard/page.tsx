"use client";
import { useState, useEffect, useRef } from "react";
import { ArrowUpRight, Bell, BellOff, Plus, Pencil } from "lucide-react";
import type { Dish, Ticket } from "@/db/schema";
import { api, Brand, Modal, Seat, QR, Receipt, money } from "../shared";
type Stat = { period: string; count: number; sales: number };
const blank = {
  id: 0,
  name: "",
  description: "",
  category: "",
  price: 0,
  available: true,
  featured: false,
  veg: false,
  image: "",
};
export default function Dashboard() {
  const [page, P] = useState("Kitchen"),
    [key, K] = useState(""),
    [locked, L] = useState(false),
    [demo, D] = useState(false),
    [error, E] = useState(""),
    [notice, N] = useState(""),
    [seat, S] = useState(1),
    [orders, O] = useState<Ticket[]>([]),
    [history, H] = useState<Ticket[]>([]),
    [menu, M] = useState<Dish[]>([]),
    [edit, A] = useState<Dish>(),
    [stats, G] = useState<Stat[]>([]),
    [unit, U] = useState("Daily"),
    [sound, B] = useState(false),
    [busy, W] = useState(false),
    [filter, F] = useState("All"),
    [search, Q] = useState("");
  const latest = useRef<number | null>(null),
    audio = useRef<AudioContext | null>(null),
    version = useRef(0);
  function ding() {
    const ctx = audio.current;
    if (ctx) {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.16;
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.7);
    }
  }
  function problem(e: Error) {
    if (e.message === "Staff password required") L(true);
    E(e.message);
  }
  async function poll() {
    const id = ++version.current;
    try {
      const data = await api(page === "History" ? "history" : "", null, key);
      if (id !== version.current) return;
      L(false);
      D(data.demo);
      O(data.active);
      H(data.history);
      const top = data.active[0];
      if (top && latest.current !== null && top.id > latest.current) {
        N(`New order #${top.id} · Table ${top.seat}`);
        if (sound) ding();
      }
      latest.current = Math.max(top?.id || 0, latest.current || 0);
      E((prev) => (prev === "Failed to fetch" ? "" : prev));
    } catch (e) {
      if (id === version.current) problem(e as Error);
    }
  }
  useEffect(() => {
    K(sessionStorage.staff || "");
  }, []);
  useEffect(() => {
    poll();
    const timer = setInterval(poll, 3000);
    return () => {
      clearInterval(timer);
      version.current++;
    };
  }, [page, key, sound]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => N(""), 9000);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    let live = true;
    function load() {
      if (page === "Menu manager")
        api("manage", null, key)
          .then((d) => live && M(d))
          .catch(problem);
      if (page === "Sales")
        api("sales=" + unit, null, key)
          .then((d) => live && G(d))
          .catch(problem);
    }
    load();
    const t = setInterval(load, 15000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [page, key, unit]);
  async function send(data: object) {
    W(true);
    E("");
    try {
      await api("", data, key);
      if (page === "Menu manager") {
        A(undefined);
        M(await api("manage", null, key));
      }
      await poll();
    } catch (e) {
      problem(e as Error);
    } finally {
      W(false);
    }
  }
  async function upload(file: File) {
    W(true);
    try {
      const img = await createImageBitmap(file),
        canvas = document.createElement("canvas");
      canvas.width = Math.min(850, img.width);
      canvas.height = (canvas.width * img.height) / img.width;
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/webp", 0.78);
      if (url.length > 600000) throw Error();
      A((prev) => prev && { ...prev, image: url });
    } catch {
      E("Please choose a smaller landscape image.");
    } finally {
      W(false);
    }
  }
  const active = orders.filter((t) => filter === "All" || filter === t.status),
    tickets = page === "History" ? history : active;
  return (
    <>
      <header>
        <div className="bar wrap">
          <Brand />
          <a href="/" target="_blank">
            Customer menu <ArrowUpRight size={16} />
          </a>
        </div>
      </header>
      <main className="wrap admin stack">
        {locked ? (
          <form
            className="stack ticket"
            onSubmit={async (e) => {
              e.preventDefault();
              const pass = new FormData(e.currentTarget).get(
                "password",
              ) as string;
              try {
                await api("", null, pass);
                sessionStorage.staff = pass;
                K(pass);
                L(false);
                E("");
              } catch {
                E("Incorrect password");
              }
            }}
          >
            <h2>Staff login</h2>
            <input
              required
              name="password"
              type="password"
              placeholder="Staff password"
            />
            <p>{error}</p>
            <button className="gold">Sign in</button>
          </form>
        ) : (
          <>
            <div className="between">
              <h2>Dashboard</h2>
              <div className="row">
                <button
                  className="outline"
                  onClick={() => {
                    if (!sound) {
                      audio.current ??= new AudioContext();
                      audio.current.resume();
                      ding();
                    }
                    B(!sound);
                  }}
                >
                  {sound ? <Bell /> : <BellOff />}Sound {sound ? "on" : "off"}
                </button>
                {!demo && key && (
                  <button
                    onClick={() => {
                      sessionStorage.removeItem("staff");
                      location.reload();
                    }}
                  >
                    Sign out
                  </button>
                )}
              </div>
            </div>
            <div className="categories">
              {["Kitchen", "History", "Menu manager", "Sales", "Table QR"].map(
                (p) => (
                  <button
                    className={page === p ? "gold" : "outline"}
                    key={p}
                    onClick={() => {
                      P(p);
                      E("");
                    }}
                  >
                    {p}
                    {p === "Kitchen" && ` (${orders.length})`}
                  </button>
                ),
              )}
            </div>
            {notice && (
              <button
                className="gold toast"
                role="alert"
                onClick={() => {
                  P("Kitchen");
                  F("All");
                  N("");
                }}
              >
                <Bell />
                {notice}
              </button>
            )}
            {error && !edit && <p role="alert">{error}</p>}
            {["Kitchen", "History"].includes(page) && (
              <>
                {page === "Kitchen" ? (
                  <div className="between">
                    <h3>Live orders</h3>
                    <select value={filter} onChange={(e) => F(e.target.value)}>
                      {["All", "New", "Preparing", "Ready"].map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <h3>Last 100 closed orders</h3>
                )}
                <div className="board">
                  {tickets.map((t) => (
                    <Receipt key={t.id} t={t}>
                      {page === "Kitchen" && (
                        <div className="between">
                          <button
                            disabled={busy}
                            onClick={() => {
                              if (confirm("Cancel order #" + t.id + "?"))
                                send({
                                  action: "status",
                                  id: t.id,
                                  status: t.status,
                                  cancel: true,
                                });
                            }}
                          >
                            Cancel
                          </button>
                          <button
                            className="gold"
                            disabled={busy}
                            onClick={() =>
                              send({
                                action: "status",
                                id: t.id,
                                status: t.status,
                              })
                            }
                          >
                            {t.status === "New"
                              ? "Start preparing"
                              : t.status === "Preparing"
                                ? "Mark ready"
                                : "Mark served"}
                          </button>
                        </div>
                      )}
                    </Receipt>
                  ))}
                </div>
                {!tickets.length && (
                  <div className="ticket empty">
                    {page === "History"
                      ? "No closed orders."
                      : "No orders in this queue. New orders appear automatically."}
                  </div>
                )}
              </>
            )}
            {page === "Table QR" && (
              <>
                <Seat seat={seat} set={S} />
                <QR seat={seat} />
              </>
            )}
            {page === "Menu manager" && (
              <>
                <div className="between">
                  <input
                    value={search}
                    onChange={(e) => Q(e.target.value)}
                    placeholder="Search dishes..."
                  />
                  <button className="gold" onClick={() => A(blank)}>
                    <Plus />
                    Add dish
                  </button>
                </div>
                {menu
                  .filter((d) =>
                    d.name.toLowerCase().includes(search.toLowerCase()),
                  )
                  .map((d) => (
                    <div className="between ticket manage" key={d.id}>
                      <img src={d.image} alt="" />
                      <div>
                        <h3>{d.name}</h3>
                        <small>
                          {d.category} · {money(d.price)}{" "}
                          {d.featured ? "· Featured" : ""}
                        </small>
                      </div>
                      <button
                        disabled={busy}
                        onClick={() =>
                          send({
                            ...d,
                            action: "save",
                            available: !d.available,
                          })
                        }
                        className={d.available ? "accent" : ""}
                      >
                        {d.available ? "Visible" : "Hidden"}
                      </button>
                      <button
                        className="outline"
                        aria-label={"Edit " + d.name}
                        onClick={() => A(d)}
                      >
                        <Pencil />
                      </button>
                    </div>
                  ))}
              </>
            )}
            {page === "Sales" && (
              <div className="ticket stack">
                <div className="between">
                  <h3>Sales · NPR</h3>
                  <select value={unit} onChange={(e) => U(e.target.value)}>
                    {["Daily", "Monthly", "Yearly"].map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <p>Served orders only · Nepal time</p>
                <strong>
                  All time: {money(stats.reduce((s, r) => s + r.sales, 0))}
                </strong>
                {stats.length === 0 && (
                  <p>
                    No completed sales yet. Mark an order served to record a
                    sale.
                  </p>
                )}
                {stats.map((r) => (
                  <div key={r.period}>
                    <div className="between">
                      <b>
                        {r.period.slice(
                          0,
                          unit === "Daily" ? 10 : unit === "Monthly" ? 7 : 4,
                        )}
                      </b>
                      <small>{r.count} orders</small>
                      {money(r.sales)}
                    </div>
                    <div className="track">
                      <div
                        style={{
                          width:
                            (r.sales / Math.max(...stats.map((s) => s.sales))) *
                              100 +
                            "%",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {demo && (
              <small>
                Demo mode · Set STAFF_PASSWORD on the server before public use.
              </small>
            )}
            {edit && (
              <Modal
                title={edit.id ? "Edit dish" : "Add dish"}
                close={() => {
                  A(undefined);
                  E("");
                }}
              >
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    send({ ...edit, id: edit.id || undefined, action: "save" });
                  }}
                >
                  {(["name", "category", "description", "price"] as const).map(
                    (k) => (
                      <label key={k}>
                        {k === "price" ? "Price (NPR)" : k}
                        <input
                          required={k !== "description"}
                          type={k === "price" ? "number" : "text"}
                          min="1"
                          max="100000"
                          list={k === "category" ? "cats" : undefined}
                          value={edit[k]}
                          onChange={(e) =>
                            A({
                              ...edit,
                              [k]:
                                k === "price"
                                  ? +e.target.value
                                  : e.target.value,
                            })
                          }
                        />
                      </label>
                    ),
                  )}
                  <datalist id="cats">
                    {[...new Set(menu.map((d) => d.category))].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </datalist>
                  {edit.image && <img src={edit.image} alt="Dish preview" />}
                  <label>
                    Upload photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) upload(f);
                      }}
                    />
                  </label>
                  <input
                    placeholder="Or paste HTTPS image URL"
                    required={!edit.image}
                    value={
                      edit.image.startsWith("data:") ||
                      edit.image.startsWith("/")
                        ? ""
                        : edit.image
                    }
                    onChange={(e) => A({ ...edit, image: e.target.value })}
                  />
                  {(["veg", "featured", "available"] as const).map((k) => (
                    <label key={k}>
                      <input
                        type="checkbox"
                        checked={edit[k]}
                        onChange={() => A({ ...edit, [k]: !edit[k] })}
                      />{" "}
                      {k === "veg"
                        ? "Vegetarian"
                        : k === "featured"
                          ? "Feature in carousel"
                          : "Visible on menu"}
                    </label>
                  ))}
                  {error && <p>{error}</p>}
                  <button className="gold" disabled={busy}>
                    Save dish
                  </button>
                </form>
              </Modal>
            )}
          </>
        )}
      </main>
    </>
  );
}
