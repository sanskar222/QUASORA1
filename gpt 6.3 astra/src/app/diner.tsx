"use client";
import { useState, useEffect } from "react";
import {
  Armchair,
  ArrowUpRight,
  ChefHat,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  ShoppingBag,
  QrCode,
  LayoutGrid,
  Soup,
  Hamburger,
  Pizza,
  Drumstick,
  CookingPot,
  IceCreamBowl,
  Martini,
  Utensils,
  Search,
  SlidersHorizontal,
  Plus,
  Minus,
  Leaf,
  X,
} from "lucide-react";
import type { Dish, Ticket } from "@/db/schema";
import { Brand, Modal, Seat, QR, Receipt, api, money } from "./shared";
const icons = {
  "All Items": LayoutGrid,
  Momo: Soup,
  Burgers: Hamburger,
  Pizza,
  Starters: Drumstick,
  Mains: CookingPot,
  Pasta: Utensils,
  Drinks: Martini,
  Desserts: IceCreamBowl,
};
export default function Diner({ initial }: { initial: Dish[] }) {
  const [menu, setMenu] = useState(initial),
    [seat, setSeat] = useState(8),
    [modal, open] = useState(""),
    [slide, setSlide] = useState(0),
    [cat, choose] = useState("All Items"),
    [q, search] = useState(""),
    [veg, V] = useState(false),
    [liked, L] = useState(false),
    [sort, S] = useState("Recommended"),
    [favorites, F] = useState<number[]>([]),
    [cart, C] = useState<Record<number, number>>({}),
    [note, N] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [tokens, T] = useState<string[]>([]),
    [tickets, R] = useState<Ticket[]>([]),
    [detail, D] = useState<Dish>();
  function refresh() {
    api("menu")
      .then(setMenu)
      .catch(() => {});
  }
  useEffect(() => {
    const n = Number(new URLSearchParams(location.search).get("table"));
    setSeat(
      Number.isInteger(n) && n > 0 && n <= 100
        ? n
        : Number(sessionStorage.seat || 8),
    );
    F(JSON.parse(localStorage.favs || "[]"));
    C(JSON.parse(sessionStorage.cart || "{}"));
    T(JSON.parse(localStorage.orders || "[]"));
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  useEffect(() => {
    if (!tokens.length) return;
    let live = true;
    const poll = () =>
      api(tokens.map((t) => "track=" + t).join("&"))
        .then((data) => {
          if (live) R(data);
        })
        .catch(() => {});
    poll();
    const timer = setInterval(poll, 4000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [tokens]);
  const featured = menu.filter((d) => d.featured).sort((a, b) => b.id - a.id),
    hero = featured[slide % featured.length];
  const categories = [
    ...new Set([
      ...Object.keys(icons).filter(
        (c) => c === "All Items" || menu.some((d) => d.category === c),
      ),
      ...menu.map((d) => d.category),
    ]),
  ];
  const dishes = menu
    .filter(
      (d) =>
        (cat === "All Items" || cat === d.category) &&
        (!veg || d.veg) &&
        (!liked || favorites.includes(d.id)) &&
        `${d.name} ${d.category} ${d.description}`
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Recommended"
        ? 0
        : sort === "Lowest price"
          ? a.price - b.price
          : b.price - a.price,
    );
  const lines = menu.filter((d) => cart[d.id]),
    count = lines.reduce((s, d) => s + cart[d.id], 0),
    total = lines.reduce((s, d) => s + d.price * cart[d.id], 0);
  function change(id: number, delta: number) {
    const next = {
      ...cart,
      [id]: Math.max(0, Math.min(50, (cart[id] || 0) + delta)),
    };
    C(next);
    sessionStorage.cart = JSON.stringify(next);
    E("");
  }
  function add(d: Dish, large = false) {
    return cart[d.id] ? (
      <div className="step">
        <button
          disabled={busy}
          aria-label={"Remove " + d.name}
          onClick={() => change(d.id, -1)}
        >
          <Minus />
        </button>
        {cart[d.id]}
        <button
          disabled={busy || cart[d.id] >= 50}
          aria-label={"Add " + d.name}
          onClick={() => change(d.id, 1)}
        >
          <Plus />
        </button>
      </div>
    ) : (
      <button
        aria-label={"Add " + d.name + " to cart"}
        className={"gold " + (large ? "" : "plus")}
        onClick={() => change(d.id, 1)}
      >
        <Plus />
        {large && "Add to Cart"}
      </button>
    );
  }
  async function submit() {
    B(true);
    E("");
    try {
      const items = lines.map((d) => ({
        id: d.id,
        qty: cart[d.id],
        price: d.price,
      }));
      const signature = JSON.stringify({ items, seat, note });
      if (signature !== sessionStorage.signature) {
        sessionStorage.token = crypto.randomUUID();
        sessionStorage.signature = signature;
      }
      const token = sessionStorage.token;
      await api("", { action: "order", items, seat, note, token });
      const ids = [token, ...tokens].slice(0, 30);
      T(ids);
      localStorage.orders = JSON.stringify(ids);
      sessionStorage.removeItem("signature");
      sessionStorage.cart = "{}";
      C({});
      N("");
      open("Order placed");
    } catch (e) {
      refresh();
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  const table = (
    <Seat
      seat={seat}
      set={(n) => {
        setSeat(n);
        sessionStorage.seat = n;
        history.replaceState(null, "", "/?table=" + n);
      }}
    />
  );
  const reset = () => {
    V(false);
    L(false);
    S("Recommended");
    search("");
    choose("All Items");
  };
  return (
    <>
      <header>
        <div className="wrap bar">
          <Brand />
          <nav>
            <button
              className="active"
              onClick={() => {
                reset();
                window.scrollTo(0, 0);
              }}
            >
              Menu
            </button>
            <button onClick={() => open("My Orders")}>
              My Orders
              {tickets.some(
                (t) => !["Served", "Cancelled"].includes(t.status),
              ) && <i />}
            </button>
            <a href="/dashboard" target="_blank">
              Dashboard <ArrowUpRight size={16} />
            </a>
          </nav>
          <div className="row actions">
            <button className="tableBtn" onClick={() => open("Select table")}>
              <Armchair />
              Table {String(seat).padStart(2, "0")}
              <ChevronDown size={15} />
            </button>
            <button
              className="outline square"
              aria-label="Table QR code"
              onClick={() => open("Table QR code")}
            >
              <QrCode />
            </button>
            <button className="gold cart" onClick={() => open("Your Cart")}>
              <ShoppingBag />
              <span>Cart</span>
              <b>{count}</b>
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {hero && (
          <section className="hero">
            <img
              key={hero.image}
              src={hero.image}
              fetchPriority="high"
              alt={hero.name}
            />
            <div className="copy">
              <div className="eyebrow">
                <ChefHat size={21} /> Chef’s Special
              </div>
              <h1 className={hero.name.length > 18 ? "long" : ""}>
                {hero.name.split(" ").slice(0, -1).join(" ")}{" "}
                <span>{hero.name.split(" ").at(-1)}</span>
              </h1>
              <p>{hero.description}</p>
              <div className="row buy">
                <strong>{money(hero.price)}</strong>
                {add(hero, true)}
              </div>
            </div>
            {featured.length > 1 && (
              <>
                <div className="dots row">
                  {featured.map((f, i) => (
                    <button
                      aria-label={f.name}
                      key={f.id}
                      className={f === hero ? "on" : ""}
                      onClick={() => setSlide(i)}
                    />
                  ))}
                </div>
                <div className="arrows row">
                  <button
                    aria-label="Previous special"
                    onClick={() =>
                      setSlide((slide + featured.length - 1) % featured.length)
                    }
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    aria-label="Next special"
                    onClick={() => setSlide((slide + 1) % featured.length)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </>
            )}
          </section>
        )}
        <div className="between heading">
          <h2>Our Menu</h2>
          <div className="row">
            <label className="search">
              <Search />
              <input
                placeholder="Search dishes..."
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              {q && (
                <button onClick={() => search("")}>
                  <X />
                </button>
              )}
            </label>
            <button
              className={
                "outline filter " +
                (veg || liked || sort !== "Recommended" ? "accent" : "")
              }
              aria-label="Filters"
              onClick={() => open("Filters")}
            >
              <SlidersHorizontal />
              <span>Filters</span>
            </button>
          </div>
        </div>
        <div className="categories">
          {categories.map((c) => {
            const Icon = icons[c as keyof typeof icons] || Utensils;
            return (
              <button
                className={cat === c ? "gold" : "outline"}
                key={c}
                onClick={() => choose(c)}
              >
                <Icon />
                {c}
              </button>
            );
          })}
        </div>
        <div className="grid">
          {dishes.map((d) => (
            <article className="card" key={d.id}>
              <button
                className="photo"
                onClick={() => {
                  D(d);
                  open("Dish details");
                }}
              >
                <img loading="lazy" src={d.image} alt={d.name} />
              </button>
              <button
                aria-label={"Favorite " + d.name}
                className="heart"
                onClick={() => {
                  const next = favorites.includes(d.id)
                    ? favorites.filter((id) => id !== d.id)
                    : [...favorites, d.id];
                  F(next);
                  localStorage.favs = JSON.stringify(next);
                }}
              >
                <Heart fill={favorites.includes(d.id) ? "#ffb522" : "none"} />
              </button>
              <div className="info">
                <h3>
                  {d.name}
                  {d.veg && <Leaf color="#70ce82" size={16} />}
                </h3>
                <p>{d.description}</p>
                <div className="between">
                  <strong>{money(d.price)}</strong>
                  {add(d)}
                </div>
              </div>
            </article>
          ))}
        </div>
        {!dishes.length && (
          <div className="stack empty">
            No dishes found
            <button className="outline" onClick={reset}>
              Clear filters
            </button>
          </div>
        )}
      </main>
      {modal && (
        <Modal title={modal} close={() => !busy && open("")}>
          {modal === "Dish details" && detail && (
            <>
              <img src={detail.image} alt={detail.name} />
              <h2>{detail.name}</h2>
              <p>{detail.description}</p>
              <div className="between">
                <strong>{money(detail.price)}</strong>
                {add(detail, true)}
              </div>
            </>
          )}
          {modal === "Filters" && (
            <>
              <label>
                <input type="checkbox" checked={veg} onChange={() => V(!veg)} />{" "}
                Vegetarian only
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={liked}
                  onChange={() => L(!liked)}
                />{" "}
                Favorites only
              </label>
              Sort by
              <select value={sort} onChange={(e) => S(e.target.value)}>
                {["Recommended", "Lowest price", "Highest price"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <button onClick={reset}>Reset all</button>
              <button className="gold" onClick={() => open("")}>
                Show {dishes.length} dishes
              </button>
            </>
          )}
          {modal === "Select table" && (
            <>
              {table}
              <button className="gold" onClick={() => open("")}>
                Done
              </button>
            </>
          )}
          {modal === "Table QR code" && <QR seat={seat} />}
          {modal === "Your Cart" &&
            (count ? (
              <>
                {table}
                {lines.map((d) => (
                  <div key={d.id} className="between">
                    <span>
                      {d.name}
                      <br />
                      {money(cart[d.id] * d.price)}
                    </span>
                    {add(d)}
                  </div>
                ))}
                <textarea
                  maxLength={400}
                  placeholder="Notes for the kitchen (optional)"
                  value={note}
                  onChange={(e) => N(e.target.value)}
                />
                <div className="between">
                  <h3>Total · Pay at counter</h3>
                  <strong>{money(total)}</strong>
                </div>
                {error && <p role="alert">{error}</p>}
                <button className="gold" disabled={busy} onClick={submit}>
                  {busy ? "Sending…" : "Place Order"}
                </button>
              </>
            ) : (
              <>
                <p>Your cart is empty.</p>
                <button className="gold" onClick={() => open("")}>
                  Explore menu
                </button>
              </>
            ))}
          {["My Orders", "Order placed"].includes(modal) && (
            <>
              {modal === "Order placed" && (
                <p>Your order has been sent to the kitchen.</p>
              )}
              {!tokens.length && <p>You haven’t placed an order yet.</p>}
              {tickets.map((t) => (
                <Receipt key={t.id} t={t} />
              ))}
              <button className="gold" onClick={() => open("")}>
                Back to menu
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
