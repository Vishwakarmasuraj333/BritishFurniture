"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";

interface BannerRow {
  id: string;
  placement: "HERO" | "ANNOUNCEMENT" | "PROMO_SECTION";
  title: string;
  subtitle: string | null;
  badgeText: string | null;
  ctaText: string | null;
  ctaHref: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

interface CmsPageRow {
  id: string;
  slug: string;
  title: string;
  template: "STANDARD" | "SERVICE" | "POLICY" | "ABOUT";
  excerpt: string | null;
  body: string;
  status: "DRAFT" | "PUBLISHED";
  seoTitle: string | null;
  seoDescription: string | null;
}

interface ReviewRow {
  id: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  status: string;
  product: { name: string };
}

export default function AdminContentPage() {
  const [tab, setTab] = useState<"banners" | "pages" | "reviews">("banners");
  const [banners, setBanners] = useState<BannerRow[]>([]);
  const [pages, setPages] = useState<CmsPageRow[]>([]);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);

  const [bannerTitle, setBannerTitle] = useState("");
  const [bannerSubtitle, setBannerSubtitle] = useState("");
  const [bannerPlacement, setBannerPlacement] = useState<"HERO" | "PROMO_SECTION">("HERO");

  const [pageSlug, setPageSlug] = useState("about");
  const [pageTitle, setPageTitle] = useState("");
  const [pageTemplate, setPageTemplate] = useState<CmsPageRow["template"]>("STANDARD");
  const [pageExcerpt, setPageExcerpt] = useState("");
  const [pageBody, setPageBody] = useState("");
  const [pageStatus, setPageStatus] = useState<CmsPageRow["status"]>("PUBLISHED");
  const [pageSeoTitle, setPageSeoTitle] = useState("");
  const [pageSeoDesc, setPageSeoDesc] = useState("");

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function loadPageIntoEditor(p: CmsPageRow) {
    setPageSlug(p.slug);
    setPageTitle(p.title);
    setPageTemplate(p.template);
    setPageExcerpt(p.excerpt ?? "");
    setPageBody(p.body);
    setPageStatus(p.status);
    setPageSeoTitle(p.seoTitle ?? "");
    setPageSeoDesc(p.seoDescription ?? "");
  }

  async function load() {
    const res = await fetch("/api/v1/admin/content", { cache: "no-store" });
    const json = await res.json();
    if (res.ok) {
      setBanners(json.data.banners);
      setPages(json.data.pages);
      setReviews(json.data.reviews);
    }
  }

  useEffect(() => {
    fetch("/api/v1/admin/content", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          setBanners(json.data.banners);
          setPages(json.data.pages);
          setReviews(json.data.reviews);
          if (json.data.pages[0]) {
            loadPageIntoEditor(json.data.pages[0]);
          }
        }
      });
  }, []);

  async function createBanner(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const res = await fetch("/api/v1/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "banner",
        placement: bannerPlacement,
        title: bannerTitle,
        subtitle: bannerSubtitle,
        ctaText: "Explore Collection",
        ctaHref: "/products",
        imageUrl: "/images/catalog/hero-workspace.jpg",
        sortOrder: 0,
        isActive: true,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error?.message ?? "Failed to publish banner.");
      return;
    }
    setMsg("Banner published and storefront revalidated.");
    setBannerTitle("");
    setBannerSubtitle("");
    await load();
  }

  async function toggleBannerActive(b: BannerRow) {
    setErr(null);
    const res = await fetch("/api/v1/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "banner",
        id: b.id,
        placement: b.placement,
        title: b.title,
        subtitle: b.subtitle ?? "",
        badgeText: b.badgeText ?? "",
        ctaText: b.ctaText ?? "",
        ctaHref: b.ctaHref ?? "",
        imageUrl: b.imageUrl ?? "",
        sortOrder: b.sortOrder,
        isActive: !b.isActive,
      }),
    });
    if (res.ok) {
      setMsg(`Banner "${b.title}" ${b.isActive ? "paused" : "activated"}.`);
      await load();
    }
  }

  async function saveCmsPage(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "page",
        slug: pageSlug,
        title: pageTitle,
        template: pageTemplate,
        excerpt: pageExcerpt,
        body: pageBody,
        status: pageStatus,
        seoTitle: pageSeoTitle,
        seoDescription: pageSeoDesc,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error?.message ?? "Failed to save CMS page.");
      return;
    }
    setMsg(`Saved CMS page "/${json.data.page.slug}" and revalidated storefront.`);
    await load();
  }

  async function moderateReview(reviewId: string, status: "APPROVED" | "REJECTED") {
    const res = await fetch("/api/v1/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "review_moderate", reviewId, status }),
    });
    if (res.ok) {
      setMsg(`Review ${status.toLowerCase()}.`);
      await load();
    }
  }

  return (
    <div className="space-y-6 bf-animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-charcoal">CMS, Banners &amp; Reviews</h1>
          <p className="text-xs text-stone mt-0.5">Published changes invalidate storefront caches immediately.</p>
        </div>

        <div className="inline-flex rounded-xl bg-paper border border-border p-1 text-xs">
          {(
            [
              { id: "banners", label: `Banners (${banners.length})` },
              { id: "pages", label: `CMS Pages (${pages.length})` },
              { id: "reviews", label: `Reviews (${reviews.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-lg font-semibold transition-colors ${tab === t.id ? "bg-burgundy text-paper" : "text-stone hover:text-charcoal"
                }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {msg && <p role="status" className="rounded-xl bg-paper border border-sage/30 px-4 py-2.5 text-xs text-sage font-medium">{msg}</p>}
      {err && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-900">{err}</p>}

      {tab === "banners" && (
        <div className="space-y-6">
          <form onSubmit={createBanner} className="bg-paper border border-border rounded-2xl p-6 space-y-4 shadow-2xs">
            <h2 className="font-serif text-xl font-semibold">Publish Storefront Banner</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select value={bannerPlacement} onChange={(e) => setBannerPlacement(e.target.value as never)} className="rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm">
                <option value="HERO">Hero Banner</option>
                <option value="PROMO_SECTION">Promotional Block</option>
              </select>
              <input required value={bannerTitle} onChange={(e) => setBannerTitle(e.target.value)} placeholder="Banner headline" className="rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
              <input value={bannerSubtitle} onChange={(e) => setBannerSubtitle(e.target.value)} placeholder="Subtitle" className="rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <button type="submit" className="rounded-xl bg-burgundy text-paper px-5 py-2.5 text-xs font-semibold">
              Publish Banner
            </button>
          </form>

          <div className="bg-paper border border-border rounded-2xl p-6 space-y-3 shadow-2xs">
            <h2 className="font-serif text-xl font-semibold">Configured Banners</h2>
            <ul className="divide-y divide-border text-xs">
              {banners.map((b) => (
                <li key={b.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] uppercase bg-linen px-2 py-0.5 rounded mr-2">{b.placement}</span>
                    <strong className="text-charcoal">{b.title}</strong>
                    {b.subtitle && <p className="text-stone mt-0.5">{b.subtitle}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleBannerActive(b)}
                    className="rounded-lg border border-border px-3 py-1.5 font-semibold text-burgundy hover:bg-linen shrink-0"
                  >
                    {b.isActive ? "Pause" : "Activate"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === "pages" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-4 min-w-0 bg-paper border border-border rounded-2xl p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold">Pages</h2>
              <button
                type="button"
                onClick={() => {
                  setPageSlug("");
                  setPageTitle("");
                  setPageTemplate("STANDARD");
                  setPageExcerpt("");
                  setPageBody("");
                  setPageStatus("PUBLISHED");
                  setPageSeoTitle("");
                  setPageSeoDesc("");
                }}
                className="text-xs font-semibold text-burgundy hover:underline"
              >
                + New Page
              </button>
            </div>
            <ul className="divide-y divide-border text-xs">
              {pages.map((p) => (
                <li key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-charcoal truncate">{p.title}</p>
                    <p className="font-mono text-stone">/{p.slug} · {p.status}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link href={`/${p.slug}`} target="_blank" aria-label={`Preview ${p.title}`} className="text-stone hover:text-burgundy">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => loadPageIntoEditor(p)}
                      className="text-burgundy font-semibold hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <form onSubmit={saveCmsPage} className="lg:col-span-8 min-w-0 bg-paper border border-border rounded-2xl p-6 space-y-4 shadow-2xs">
            <h2 className="font-serif text-xl font-semibold">CMS Page Editor</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">URL Slug *</label>
                <input required value={pageSlug} onChange={(e) => setPageSlug(e.target.value)} placeholder="about" className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Page Title *</label>
                <input required value={pageTitle} onChange={(e) => setPageTitle(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Template</label>
                <select value={pageTemplate} onChange={(e) => setPageTemplate(e.target.value as CmsPageRow["template"])} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm">
                  <option value="STANDARD">Standard</option>
                  <option value="ABOUT">About Us</option>
                  <option value="SERVICE">Service</option>
                  <option value="POLICY">Policy</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Status</label>
                <select value={pageStatus} onChange={(e) => setPageStatus(e.target.value as CmsPageRow["status"])} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm">
                  <option value="PUBLISHED">Published</option>
                  <option value="DRAFT">Draft</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Excerpt</label>
                <input value={pageExcerpt} onChange={(e) => setPageExcerpt(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">SEO Title</label>
                <input value={pageSeoTitle} onChange={(e) => setPageSeoTitle(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">SEO Meta Description</label>
              <input value={pageSeoDesc} onChange={(e) => setPageSeoDesc(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Content Body (Markdown headings &amp; lists supported) *</label>
              <textarea required rows={7} value={pageBody} onChange={(e) => setPageBody(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm font-mono" />
            </div>

            <button type="submit" className="rounded-xl bg-burgundy text-paper px-5 py-2.5 text-xs font-semibold">
              Save &amp; Publish Page
            </button>
          </form>
        </div>
      )}

      {tab === "reviews" && (
        <section className="bg-paper border border-border rounded-2xl p-6 space-y-3 shadow-2xs">
          <h2 className="font-serif text-xl font-semibold">Customer Review Moderation</h2>
          {reviews.length === 0 ? (
            <p className="text-xs text-stone">No customer reviews submitted yet.</p>
          ) : (
            <ul className="divide-y divide-border text-xs">
              {reviews.map((r) => (
                <li key={r.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-charcoal">{r.title} ({r.rating}/5) — {r.product.name}</p>
                    <p className="text-stone mt-0.5">{r.body}</p>
                    <p className="text-stone mt-0.5">By {r.authorName} · Status: {r.status}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button type="button" onClick={() => void moderateReview(r.id, "APPROVED")} className="rounded-lg border border-sage/40 px-3 py-1 text-sage font-semibold hover:bg-green-50">Approve</button>
                    <button type="button" onClick={() => void moderateReview(r.id, "REJECTED")} className="rounded-lg border border-burgundy/40 px-3 py-1 text-burgundy font-semibold hover:bg-burgundy-soft">Reject</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
