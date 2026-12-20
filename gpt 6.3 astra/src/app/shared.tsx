"use client";
import { QRCodeSVG } from "qrcode.react";
import { Printer, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Ticket } from "@/db/schema";
export const money = (v: number) => "Rs. " + v.toLocaleString("en-IN");
export async function api(query: string, body?: unknown, key = "") {
  const r = await fetch("/api/dining?" + query, {
    headers: { "Content-Type": "application/json", "x-staff": key },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
  if (!r.ok) throw Error((await r.json()).error || "Request failed");
  return r.json();
}
export function Brand() {
  return (
    <a href="/" className="brand">
      <svg viewBox="0 0 56 38" width="48" fill="currentColor">
        <path d="M0 35 20 6l6 9L35 1l21 34H44L35 16 24 35H13l9-14-2-4L9 35Z" />
        <path d="m29 35 6-11 6 11Z" />
      </svg>
      Himalaya
    </a>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section className="stack">
        <div className="between">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
export function Seat({
  seat,
  set,
}: {
  seat: number;
  set: (n: number) => void;
}) {
  return (
    <select
      aria-label="Table number"
      value={seat}
      onChange={(e) => set(+e.target.value)}
    >
      {Array.from({ length: 100 }, (_, i) => (
        <option key={i} value={i + 1}>
          Table {String(i + 1).padStart(2, "0")}
        </option>
      ))}
    </select>
  );
}
export function QR({ seat }: { seat: number }) {
  return (
    <div className="qr stack">
      <h2>Himalaya · Table {seat}</h2>
      <QRCodeSVG
        size={232}
        marginSize={4}
        value={location.origin + "/?table=" + seat}
      />
      <p>Scan to view the menu and order at your table.</p>
      <button className="gold" onClick={() => window.print()}>
        <Printer />
        Print QR code
      </button>
    </div>
  );
}
export function Receipt({
  t,
  children,
}: {
  t: Ticket;
  children?: React.ReactNode;
}) {
  return (
    <article className="ticket stack">
      <div className="between">
        <h3>
          Table {t.seat} · #{t.id}
        </h3>
        <b className="accent">{t.status}</b>
      </div>
      <small>
        {new Date(t.created).toLocaleString("en-GB", {
          timeZone: "Asia/Kathmandu",
        })}{" "}
        NPT
      </small>
      {t.items.map((i, k) => (
        <div className="between" key={k}>
          <span>
            {i.qty} × {i.name}
          </span>
          {money(i.price * i.qty)}
        </div>
      ))}
      {t.note && <p>Note: {t.note}</p>}
      <strong>Total: {money(t.total)}</strong>
      {children}
    </article>
  );
}
