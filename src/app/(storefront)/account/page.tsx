"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LogOut, MapPin, Package, Plus, Trash2, UserCheck, Pencil } from "lucide-react";
import { formatGbp } from "@/lib/money";
import { useStore } from "@/components/providers/StoreProvider";

interface OrderRow {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalPence: number;
  createdAt: string;
}

interface AddressRow {
  id: string;
  label: string | null;
  recipientName: string;
  line1: string;
  city: string;
  postcode: string;
}

export default function AccountPage() {
  const router = useRouter();
  const { user, refreshUser, refreshCart, notify } = useStore();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [addresses, setAddresses] = useState<AddressRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [newRecipient, setNewRecipient] = useState("");
  const [newLine1, setNewLine1] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newPostcode, setNewPostcode] = useState("");

  const [editingProfile, setEditingProfile] = useState(false);
  const [profFirst, setProfFirst] = useState("");
  const [profLast, setProfLast] = useState("");
  const [profPhone, setProfPhone] = useState("");
  const [profCompany, setProfCompany] = useState("");

  async function loadAccountData() {
    setLoading(true);
    try {
      const [ordRes, addrRes] = await Promise.all([
        fetch("/api/v1/orders", { cache: "no-store" }),
        fetch("/api/v1/customers/addresses", { cache: "no-store" }),
      ]);
      if (ordRes.ok) {
        const j = await ordRes.json();
        setOrders(j.data?.orders ?? []);
      }
      if (addrRes.ok) {
        const j = await addrRes.json();
        setAddresses(j.data?.addresses ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      if (!user) {
        if (active) setLoading(false);
        return;
      }
      try {
        const [ordRes, addrRes] = await Promise.all([
          fetch("/api/v1/orders", { cache: "no-store" }),
          fetch("/api/v1/customers/addresses", { cache: "no-store" }),
        ]);
        if (!active) return;
        if (ordRes.ok) {
          const j = await ordRes.json();
          setOrders(j.data?.orders ?? []);
        }
        if (addrRes.ok) {
          const j = await addrRes.json();
          setAddresses(j.data?.addresses ?? []);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    await refreshUser();
    await refreshCart();
    notify("You have been signed out.", "info");
    router.push("/");
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/customers/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipientName: newRecipient,
        line1: newLine1,
        city: newCity,
        postcode: newPostcode,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message ?? "Invalid UK address.", "error");
      return;
    }
    setNewRecipient("");
    setNewLine1("");
    setNewCity("");
    setNewPostcode("");
    notify("Address saved.", "success");
    await loadAccountData();
  }

  async function handleDeleteAddress(id: string) {
    await fetch(`/api/v1/customers/addresses?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadAccountData();
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: profFirst,
        lastName: profLast,
        phone: profPhone,
        companyName: profCompany,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message ?? "Unable to update profile.", "error");
      return;
    }
    await refreshUser();
    setEditingProfile(false);
    notify("Profile details updated.", "success");
  }

  if (!user && !loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center bf-animate-fade-in">
        <div className="bg-paper border border-border rounded-3xl p-10 shadow-xs space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-burgundy-soft text-burgundy mx-auto flex items-center justify-center">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-serif text-3xl font-semibold text-charcoal">My Account</h1>
            <p className="text-sm text-stone mt-2 leading-relaxed">
              Sign in to view your order history, saved UK addresses, and commercial trade profile.
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/account/login"
              className="rounded-xl bg-burgundy text-paper px-6 py-3 text-sm font-semibold hover:bg-burgundy-dark"
            >
              Sign In
            </Link>
            <Link
              href="/account/register"
              className="rounded-xl border border-border bg-ivory px-6 py-3 text-sm font-medium hover:bg-linen"
            >
              Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8 bf-animate-fade-in">
      <div className="rounded-3xl bg-linen/70 border border-border p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold mb-1">
            Customer &amp; Trade Portal
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal">
            Welcome, {user?.firstName} {user?.lastName}
          </h1>
          <p className="text-sm text-stone mt-1">
            {user?.email} {user?.companyName ? `· ${user.companyName}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setProfFirst(user?.firstName ?? "");
              setProfLast(user?.lastName ?? "");
              setProfPhone(user?.phone ?? "");
              setProfCompany(user?.companyName ?? "");
              setEditingProfile((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-paper px-4 py-2.5 text-xs font-semibold text-charcoal hover:bg-ivory transition-colors"
          >
            <Pencil className="w-3.5 h-3.5 text-burgundy" />
            {editingProfile ? "Close Profile" : "Edit Profile"}
          </button>
          {user && user.roleCode !== "CUSTOMER" && (
            <Link
              href="/admin"
              className="rounded-xl bg-charcoal text-ivory px-4 py-2.5 text-xs font-semibold hover:bg-burgundy transition-colors"
            >
              Open Admin Console
            </Link>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-paper px-4 py-2.5 text-xs font-semibold text-charcoal hover:bg-ivory transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Real Account Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-paper border border-border rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-stone">Recorded Orders</p>
            <p className="font-serif text-3xl font-semibold text-charcoal mt-1 tabular-nums">
              {orders.length}
            </p>
          </div>
          <Package className="w-6 h-6 text-burgundy" />
        </div>
        <div className="bg-paper border border-border rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-stone">Saved UK Delivery Addresses</p>
            <p className="font-serif text-3xl font-semibold text-charcoal mt-1 tabular-nums">
              {addresses.length}
            </p>
          </div>
          <MapPin className="w-6 h-6 text-burgundy" />
        </div>
      </div>

      {editingProfile && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-paper border border-burgundy/30 rounded-3xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end bf-animate-pop-in"
        >
          <div>
            <label className="block text-xs font-medium mb-1">First Name *</label>
            <input required value={profFirst} onChange={(e) => setProfFirst(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Last Name *</label>
            <input required value={profLast} onChange={(e) => setProfLast(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Phone</label>
            <input value={profPhone} onChange={(e) => setProfPhone(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs" />
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-xs font-medium mb-1">Company</label>
              <input value={profCompany} onChange={(e) => setProfCompany(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs" />
            </div>
            <button type="submit" className="rounded-xl bg-burgundy text-paper px-4 py-2 text-xs font-semibold">
              Save
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Order History */}
        <section className="lg:col-span-7 bg-paper border border-border rounded-3xl p-6 sm:p-7">
          <h2 className="font-serif text-2xl font-semibold mb-4 flex items-center gap-2">
            <Package className="w-5 h-5 text-burgundy" />
            Order History
          </h2>
          {orders.length === 0 ? (
            <div className="py-8 text-center text-sm text-stone">
              No orders placed yet.{" "}
              <Link href="/products" className="text-burgundy font-semibold hover:underline">
                Browse catalogue →
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="py-4 flex items-center justify-between gap-4 text-sm"
                >
                  <div>
                    <Link
                      href={`/orders/${ord.orderNumber}`}
                      className="font-mono font-semibold text-burgundy hover:underline"
                    >
                      {ord.orderNumber}
                    </Link>
                    <p className="text-xs text-stone mt-1">
                      {new Date(ord.createdAt).toLocaleDateString("en-GB")} ·{" "}
                      {ord.status.replace("_", " ")} ({ord.paymentStatus})
                    </p>
                  </div>
                  <span className="font-semibold text-charcoal tabular-nums">
                    {formatGbp(ord.totalPence)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Address Book */}
        <section className="lg:col-span-5 bg-paper border border-border rounded-3xl p-6 sm:p-7 space-y-5">
          <h2 className="font-serif text-2xl font-semibold flex items-center gap-2">
            <MapPin className="w-5 h-5 text-burgundy" />
            Address Book
          </h2>

          {addresses.length > 0 && (
            <ul className="space-y-2.5">
              {addresses.map((a) => (
                <li
                  key={a.id}
                  className="rounded-2xl border border-border bg-ivory p-4 text-xs flex justify-between items-start gap-2"
                >
                  <div>
                    <p className="font-semibold text-charcoal">{a.recipientName}</p>
                    <p className="text-stone mt-0.5">
                      {a.line1}, {a.city} {a.postcode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAddress(a.id)}
                    aria-label="Delete address"
                    className="text-stone hover:text-burgundy p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleAddAddress} className="space-y-3 pt-4 border-t border-border">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Add UK Address
            </p>
            <input
              type="text"
              required
              value={newRecipient}
              onChange={(e) => setNewRecipient(e.target.value)}
              placeholder="Recipient name"
              className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={newLine1}
              onChange={(e) => setNewLine1(e.target.value)}
              placeholder="Street address"
              className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                placeholder="City"
                className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={newPostcode}
                onChange={(e) => setNewPostcode(e.target.value)}
                placeholder="Postcode (SO15 3EU)"
                className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs uppercase"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-burgundy text-paper py-2.5 text-xs font-semibold hover:bg-burgundy-dark transition-colors"
            >
              Save Address
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
