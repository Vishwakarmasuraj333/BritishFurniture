"use client";

import React, { useEffect, useState } from "react";
import { Plus, Archive, CheckCircle2, Upload, Pencil, X } from "lucide-react";
import { formatGbp } from "@/lib/money";
import { ProductImage } from "@/components/ui/ProductImage";

interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  sku: string;
  pricePence: number;
  compareAtPricePence: number | null;
  shortDescription: string | null;
  description: string | null;
  dimensions: string | null;
  materialsAndCare: string | null;
  leadTimeDays: number | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED" | "DISCONTINUED";
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  isBundle: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  availableStock: number;
  category: { id: string; name: string };
  images: Array<{ id: string; url: string; altText: string }>;
}

interface CategoryOption {
  id: string;
  name: string;
  parent: { name: string } | null;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [confirmArchive, setConfirmArchive] = useState<AdminProduct | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create form state
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [priceGbp, setPriceGbp] = useState("299.00");
  const [initialStock, setInitialStock] = useState("10");
  const [shortDescription, setShortDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("/images/catalog/op000225_1.jpg");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("PUBLISHED");

  // Edit form state
  const [editName, setEditName] = useState("");
  const [editSku, setEditSku] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editPriceGbp, setEditPriceGbp] = useState("");
  const [editCompareGbp, setEditCompareGbp] = useState("");
  const [editStatus, setEditStatus] = useState<AdminProduct["status"]>("PUBLISHED");
  const [editShortDesc, setEditShortDesc] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editDimensions, setEditDimensions] = useState("");
  const [editMaterials, setEditMaterials] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editSeoTitle, setEditSeoTitle] = useState("");
  const [editSeoDesc, setEditSeoDesc] = useState("");
  const [editFeatured, setEditFeatured] = useState(false);
  const [editBestseller, setEditBestseller] = useState(false);
  const [editNewArrival, setEditNewArrival] = useState(false);
  const [editBundle, setEditBundle] = useState(false);

  async function loadAll(qOverride?: string, statusOverride?: string) {
    setLoading(true);
    try {
      const qVal = qOverride ?? search;
      const stVal = statusOverride ?? statusFilter;
      const params = new URLSearchParams();
      if (qVal.trim()) params.set("q", qVal.trim());
      if (stVal && stVal !== "ALL") params.set("status", stVal);
      const [pRes, cRes] = await Promise.all([
        fetch(`/api/v1/admin/products?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/v1/admin/categories", { cache: "no-store" }),
      ]);
      const pJson = await pRes.json();
      const cJson = await cRes.json();
      if (pRes.ok) setProducts(pJson.data.products);
      if (cRes.ok) {
        setCategories(cJson.data.categories);
        if (!categoryId && cJson.data.categories[0]) {
          setCategoryId(cJson.data.categories[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/admin/products", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/v1/admin/categories", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([pJson, cJson]) => {
        if (pJson.success) setProducts(pJson.data.products);
        if (cJson.success) {
          setCategories(cJson.data.categories);
          if (cJson.data.categories[0]) {
            setCategoryId((prev) => prev || cJson.data.categories[0].id);
          }
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleImageUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    target: "create" | "edit"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/v1/admin/upload", { method: "POST", body: fd });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error?.message ?? "Image upload failed.");
    } else {
      if (target === "create") setImageUrl(json.data.url);
      else setEditImageUrl(json.data.url);
      setFeedback("Image uploaded securely.");
    }
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    const pricePence = Math.round(Number(priceGbp) * 100);

    const res = await fetch("/api/v1/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        sku,
        categoryId,
        pricePence,
        initialStock: Number(initialStock),
        shortDescription,
        status,
        images: imageUrl
          ? [{ url: imageUrl, altText: name, isPrimary: true }]
          : [],
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error?.message ?? "Failed to create product.");
      return;
    }
    setFeedback(`Created "${json.data.product.name}".`);
    setName("");
    setSku("");
    setShortDescription("");
    setShowCreate(false);
    await loadAll();
  }

  function startEditing(p: AdminProduct) {
    setEditing(p);
    setShowCreate(false);
    setErrorMsg(null);
    setFeedback(null);
    setEditName(p.name);
    setEditSku(p.sku);
    setEditCategoryId(p.category.id);
    setEditPriceGbp((p.pricePence / 100).toFixed(2));
    setEditCompareGbp(p.compareAtPricePence ? (p.compareAtPricePence / 100).toFixed(2) : "");
    setEditStatus(p.status);
    setEditShortDesc(p.shortDescription ?? "");
    setEditDesc(p.description ?? "");
    setEditDimensions(p.dimensions ?? "");
    setEditMaterials(p.materialsAndCare ?? "");
    setEditImageUrl(p.images[0]?.url ?? "");
    setEditSeoTitle(p.seoTitle ?? "");
    setEditSeoDesc(p.seoDescription ?? "");
    setEditFeatured(p.isFeatured);
    setEditBestseller(p.isBestseller);
    setEditNewArrival(p.isNewArrival);
    setEditBundle(p.isBundle);
  }

  async function handleUpdateProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setErrorMsg(null);
    setFeedback(null);
    const pricePence = Math.round(Number(editPriceGbp) * 100);
    const compareAtPricePence = editCompareGbp.trim()
      ? Math.round(Number(editCompareGbp) * 100)
      : null;

    const res = await fetch(`/api/v1/admin/products/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editName,
        sku: editSku,
        categoryId: editCategoryId,
        pricePence,
        compareAtPricePence,
        status: editStatus,
        shortDescription: editShortDesc,
        description: editDesc,
        dimensions: editDimensions,
        materialsAndCare: editMaterials,
        seoTitle: editSeoTitle,
        seoDescription: editSeoDesc,
        isFeatured: editFeatured,
        isBestseller: editBestseller,
        isNewArrival: editNewArrival,
        isBundle: editBundle,
        ...(editImageUrl.trim()
          ? {
            images: [
              { url: editImageUrl.trim(), altText: editName, isPrimary: true, sortOrder: 0 },
            ],
          }
          : {}),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error?.message ?? "Failed to update product.");
      return;
    }
    setFeedback(`Updated "${json.data.product.name}" and revalidated storefront.`);
    setEditing(null);
    await loadAll();
  }

  async function togglePublish(p: AdminProduct) {
    const nextStatus = p.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    const res = await fetch(`/api/v1/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setFeedback(`Updated "${p.name}" to ${nextStatus}.`);
      await loadAll();
    }
  }

  async function archiveProduct(p: AdminProduct) {
    const res = await fetch(`/api/v1/admin/products/${p.id}`, { method: "DELETE" });
    setConfirmArchive(null);
    if (res.ok) {
      setFeedback(`Archived "${p.name}". Historical orders remain intact.`);
      await loadAll();
    }
  }

  const publishedCount = products.filter((p) => p.status === "PUBLISHED").length;
  const draftCount = products.filter((p) => p.status === "DRAFT").length;

  return (
    <div className="space-y-6 bf-animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-charcoal">Product Catalogue</h1>
          <p className="text-xs text-stone mt-0.5">
            {products.length} loaded · {publishedCount} published · {draftCount} draft
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setShowCreate((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy text-paper px-4 py-2.5 text-xs font-semibold hover:bg-burgundy-dark shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          New Product
        </button>
      </div>

      {feedback && (
        <div role="status" className="rounded-xl bg-paper border border-sage/30 px-4 py-3 text-xs text-charcoal flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-sage shrink-0" /> {feedback}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-900">
          {errorMsg}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreateProduct} className="bg-paper border border-border rounded-2xl p-6 space-y-4 shadow-xs bf-animate-pop-in">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold">Create Product</h2>
            <button type="button" onClick={() => setShowCreate(false)} aria-label="Close create form" className="p-1 text-stone">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Product Name *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SKU *</label>
              <input required value={sku} onChange={(e) => setSku(e.target.value)} placeholder="BF-CHR-NEW-01" className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category *</label>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm">
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parent ? `${c.parent.name} → ${c.name}` : c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Price (GBP £) *</label>
              <input type="number" step="0.01" min="1" required value={priceGbp} onChange={(e) => setPriceGbp(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Initial Stock *</label>
              <input type="number" min="0" required value={initialStock} onChange={(e) => setInitialStock(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Publication Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as "DRAFT" | "PUBLISHED")} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm">
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Short Description</label>
              <input value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Primary Image URL or Upload</label>
              <div className="flex gap-2">
                <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="flex-1 rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
                <label className="inline-flex items-center gap-1 rounded-xl border border-border bg-linen px-3.5 py-2 text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Upload
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void handleImageUpload(e, "create")} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="rounded-xl bg-burgundy text-paper px-5 py-2.5 text-xs font-semibold">
              Save Product
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-border px-4 py-2.5 text-xs">
              Cancel
            </button>
          </div>
        </form>
      )}

      {editing && (
        <form onSubmit={handleUpdateProduct} className="bg-paper border-2 border-burgundy/40 rounded-2xl p-6 space-y-4 shadow-sm bf-animate-pop-in">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold">
              Edit Product — <span className="font-mono text-sm text-burgundy">{editing.sku}</span>
            </h2>
            <button type="button" onClick={() => setEditing(null)} aria-label="Close editor" className="p-1 text-stone hover:text-charcoal">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Product Name *</label>
              <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SKU *</label>
              <input required value={editSku} onChange={(e) => setEditSku(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category *</label>
              <select value={editCategoryId} onChange={(e) => setEditCategoryId(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm">
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parent ? `${c.parent.name} → ${c.name}` : c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Selling Price (£ GBP) *</label>
              <input type="number" step="0.01" min="1" required value={editPriceGbp} onChange={(e) => setEditPriceGbp(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Compare-At Price (£ GBP)</label>
              <input type="number" step="0.01" min="1" value={editCompareGbp} onChange={(e) => setEditCompareGbp(e.target.value)} placeholder="Optional" className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as AdminProduct["status"])} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm">
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
                <option value="DISCONTINUED">Discontinued</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Short Description</label>
              <input value={editShortDesc} onChange={(e) => setEditShortDesc(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Primary Image URL or Upload</label>
              <div className="flex gap-2">
                <input value={editImageUrl} onChange={(e) => setEditImageUrl(e.target.value)} className="flex-1 rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
                <label className="inline-flex items-center gap-1 rounded-xl border border-border bg-linen px-3.5 py-2 text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Upload
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void handleImageUpload(e, "edit")} className="hidden" />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Dimensions</label>
              <input value={editDimensions} onChange={(e) => setEditDimensions(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Materials &amp; Care</label>
              <input value={editMaterials} onChange={(e) => setEditMaterials(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SEO Title</label>
              <input value={editSeoTitle} onChange={(e) => setEditSeoTitle(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SEO Meta Description</label>
              <input value={editSeoDesc} onChange={(e) => setEditSeoDesc(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Full Product Description</label>
            <textarea rows={3} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={editFeatured} onChange={(e) => setEditFeatured(e.target.checked)} /> Featured
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={editBestseller} onChange={(e) => setEditBestseller(e.target.checked)} /> Bestseller
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={editNewArrival} onChange={(e) => setEditNewArrival(e.target.checked)} /> New Arrival
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={editBundle} onChange={(e) => setEditBundle(e.target.checked)} /> Bundle
            </label>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="rounded-xl bg-burgundy text-paper px-5 py-2.5 text-xs font-semibold">
              Update Product
            </button>
            <button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-border px-4 py-2.5 text-xs">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Search & Status Filter */}
      <div className="bg-paper border border-border rounded-2xl p-4 flex flex-wrap gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by product name or SKU…"
          className="flex-1 min-w-[220px] rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            void loadAll(search, e.target.value);
          }}
          className="rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs font-medium"
        >
          <option value="ALL">All Statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="DISCONTINUED">Discontinued</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <button type="button" onClick={() => void loadAll()} className="rounded-xl bg-charcoal text-ivory px-4 py-2 text-xs font-semibold hover:bg-burgundy transition-colors">
          Filter
        </button>
      </div>

      {/* Table */}
      <div className="bg-paper border border-border rounded-2xl overflow-x-auto shadow-2xs">
        {loading ? (
          <p className="p-6 text-sm text-stone">Loading products…</p>
        ) : products.length === 0 ? (
          <p className="p-8 text-center text-sm text-stone">No products match the active filter.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-linen/70 border-b border-border text-stone">
              <tr>
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-4">SKU</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Price</th>
                <th className="py-3.5 px-4">Stock</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-ivory/70 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-ivory border border-border p-1 shrink-0">
                        <ProductImage
                          src={p.images[0]?.url}
                          alt={p.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <span className="font-medium text-charcoal">{p.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-stone">{p.sku}</td>
                  <td className="py-3 px-4 text-stone">{p.category.name}</td>
                  <td className="py-3 px-4 font-semibold tabular-nums">{formatGbp(p.pricePence)}</td>
                  <td className="py-3 px-4 tabular-nums">{p.availableStock}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2.5 py-0.5 rounded-full font-semibold ${p.status === "PUBLISHED" ? "bg-green-50 text-sage" : "bg-linen text-stone"}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                    <button type="button" onClick={() => startEditing(p)} className="text-charcoal hover:text-burgundy font-semibold inline-flex items-center gap-1">
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button type="button" onClick={() => void togglePublish(p)} className="text-burgundy hover:underline font-semibold">
                      {p.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                    </button>
                    {p.status !== "ARCHIVED" && (
                      <button type="button" onClick={() => setConfirmArchive(p)} className="text-stone hover:text-burgundy inline-flex items-center gap-1">
                        <Archive className="w-3.5 h-3.5" /> Archive
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Accessible Archive Confirmation Dialog */}
      {confirmArchive && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-prod-title"
        >
          <div className="bg-paper border border-border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl bf-animate-pop-in">
            <h2 id="archive-prod-title" className="font-serif text-xl font-semibold text-charcoal">
              Archive Product?
            </h2>
            <p className="text-xs text-stone leading-relaxed">
              Archiving <strong>{confirmArchive.name}</strong> removes it from the storefront catalogue while preserving all historical order snapshots.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmArchive(null)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void archiveProduct(confirmArchive)}
                className="rounded-xl bg-burgundy text-paper px-4 py-2 text-xs font-semibold"
              >
                Confirm Archive
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
