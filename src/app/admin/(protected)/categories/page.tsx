"use client";

import React, { useEffect, useState } from "react";
import { Plus, Archive, FolderTree } from "lucide-react";

interface CatRow {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  isVisibleInNav: boolean;
  isArchived: boolean;
  parent: { id: string; name: string } | null;
  _count: { products: number };
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CatRow[]>([]);
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [sortOrder, setSortOrder] = useState("10");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/v1/admin/categories", { cache: "no-store" });
    const json = await res.json();
    if (res.ok) setCategories(json.data.categories);
  }

  useEffect(() => {
    fetch("/api/v1/admin/categories", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setCategories(json.data.categories);
      });
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const res = await fetch("/api/v1/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        parentId: parentId || null,
        sortOrder: Number(sortOrder),
        isVisibleInNav: true,
      }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error?.message ?? "Failed to create category.");
    else {
      setMessage(`Category "${json.data.category.name}" created.`);
      setName("");
      await load();
    }
  }

  async function handleArchive(id: string) {
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/v1/admin/categories/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) setError(json.error?.message ?? "Unable to archive category.");
    else {
      setMessage("Category archived.");
      await load();
    }
  }

  async function toggleNavVisibility(c: CatRow) {
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/v1/admin/categories/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isVisibleInNav: !c.isVisibleInNav }),
    });
    const json = await res.json();
    if (!res.ok) setError(json.error?.message ?? "Unable to update category.");
    else {
      setMessage(`Updated navigation visibility for "${c.name}".`);
      await load();
    }
  }

  return (
    <div className="space-y-6 bf-animate-fade-in">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-charcoal">Category Hierarchy</h1>
        <p className="text-xs text-stone mt-0.5">
          Manage top-level departments, mega-menu subcategories, and storefront visibility.
        </p>
      </div>

      {message && <p role="status" className="rounded-xl bg-paper border border-sage/30 px-4 py-2.5 text-xs text-sage font-medium">{message}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-900">{error}</p>}

      <form onSubmit={handleCreate} className="bg-paper border border-border rounded-2xl p-5 flex flex-wrap gap-3 items-end shadow-2xs">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-medium mb-1">Category Name *</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
        </div>
        <div className="min-w-[180px]">
          <label className="block text-xs font-medium mb-1">Parent Category</label>
          <select value={parentId} onChange={(e) => setParentId(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm">
            <option value="">None (Root Department)</option>
            {categories.filter((c) => !c.parent && !c.isArchived).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="w-24">
          <label className="block text-xs font-medium mb-1">Sort</label>
          <input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
        </div>
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy text-paper px-5 py-2.5 text-xs font-semibold hover:bg-burgundy-dark">
          <Plus className="w-4 h-4" /> Create
        </button>
      </form>

      <div className="bg-paper border border-border rounded-2xl overflow-x-auto shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-linen/70 border-b border-border text-stone">
            <tr>
              <th className="py-3.5 px-4">Category</th>
              <th className="py-3.5 px-4">Slug</th>
              <th className="py-3.5 px-4">Parent</th>
              <th className="py-3.5 px-4">Products</th>
              <th className="py-3.5 px-4">Navigation</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {categories.map((c) => (
              <tr key={c.id} className="hover:bg-ivory/70">
                <td className="py-3 px-4 font-medium text-charcoal">
                  <span className="inline-flex items-center gap-1.5">
                    {!c.parent && <FolderTree className="w-3.5 h-3.5 text-burgundy" />}
                    {c.parent ? `↳ ${c.name}` : c.name}
                  </span>
                </td>
                <td className="py-3 px-4 font-mono text-stone">{c.slug}</td>
                <td className="py-3 px-4 text-stone">{c.parent?.name ?? "Root"}</td>
                <td className="py-3 px-4 tabular-nums">{c._count.products}</td>
                <td className="py-3 px-4">
                  <span className={`px-2.5 py-0.5 rounded-full font-semibold ${c.isArchived ? "bg-red-50 text-burgundy" : c.isVisibleInNav ? "bg-green-50 text-sage" : "bg-linen text-stone"}`}>
                    {c.isArchived ? "Archived" : c.isVisibleInNav ? "Visible" : "Hidden"}
                  </span>
                </td>
                <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                  {!c.isArchived && (
                    <>
                      <button type="button" onClick={() => void toggleNavVisibility(c)} className="text-burgundy hover:underline font-semibold">
                        {c.isVisibleInNav ? "Hide in Nav" : "Show in Nav"}
                      </button>
                      <button type="button" onClick={() => void handleArchive(c.id)} className="text-stone hover:text-burgundy inline-flex items-center gap-1">
                        <Archive className="w-3.5 h-3.5" /> Archive
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
