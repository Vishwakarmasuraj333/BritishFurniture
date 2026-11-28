import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { db } from "@/lib/db";
import { getFallbackCmsPageBySlug } from "@/lib/catalog-fallback";
import { CookieSettingsButton } from "@/components/privacy/CookieSettingsButton";

export const dynamic = "force-dynamic";

async function loadCmsPage(slug: string) {
  try {
    const page = await db.cmsPage.findUnique({ where: { slug } });
    if (page) {
      return page.status === "PUBLISHED" ? page : null;
    }
    const count = await db.cmsPage.count();
    if (count === 0) return getFallbackCmsPageBySlug(slug);
    return null;
  } catch {
    return getFallbackCmsPageBySlug(slug);
  }
}

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-charcoal">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function renderCmsBody(body: string) {
  const blocks = body.split(/\n\n+/);
  return blocks.map((block, idx) => {
    const trimmed = block.trim();
    if (!trimmed) return null;

    if (trimmed.startsWith("### ")) {
      return (
        <h3 key={idx} className="font-serif text-xl font-semibold text-charcoal pt-2">
          {trimmed.slice(4)}
        </h3>
      );
    }
    if (trimmed.startsWith("## ")) {
      return (
        <h2 key={idx} className="font-serif text-2xl sm:text-3xl font-semibold text-charcoal pt-4 border-b border-border/70 pb-2">
          {trimmed.slice(3)}
        </h2>
      );
    }

    const lines = trimmed.split("\n");
    if (lines.every((l) => l.trim().startsWith("- "))) {
      return (
        <ul key={idx} className="list-disc pl-6 space-y-2 text-stone">
          {lines.map((line, li) => (
            <li key={li}>{renderInlineBold(line.trim().slice(2))}</li>
          ))}
        </ul>
      );
    }

    return (
      <p key={idx} className="text-stone leading-relaxed">
        {renderInlineBold(trimmed)}
      </p>
    );
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (slug.includes(".")) return { title: "Page Not Found" };
  const page = await loadCmsPage(slug);
  if (!page) return { title: "Page Not Found" };
  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription ?? page.excerpt ?? undefined,
    alternates: { canonical: `/${page.slug}` },
  };
}

export default async function CmsContentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug.includes(".")) {
    notFound();
  }
  const page = await loadCmsPage(slug);

  if (!page) {
    notFound();
  }

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-12 bf-animate-fade-in">
      <div className="rounded-3xl bg-linen/70 border border-border p-8 sm:p-10 mb-8">
        <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold mb-2">
          British Furniture · {page.template}
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-charcoal leading-tight">
          {page.title}
        </h1>
        {page.excerpt && (
          <p className="mt-3 text-base text-stone leading-relaxed">
            {page.excerpt}
          </p>
        )}
      </div>

      <div className="bg-paper border border-border rounded-3xl p-6 sm:p-10 space-y-4 text-sm sm:text-base shadow-2xs">
        {renderCmsBody(page.body)}
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/products"
          className="inline-flex items-center gap-2 rounded-xl bg-burgundy text-paper px-6 py-3 text-sm font-semibold hover:bg-burgundy-dark transition-colors"
        >
          Browse Catalogue <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          href="/contact"
          className="rounded-xl border border-border bg-paper px-6 py-3 text-sm font-medium hover:bg-linen transition-colors"
        >
          Contact Trade Team
        </Link>
        {page.slug === "privacy-policy" && (
          <CookieSettingsButton
            label="Manage Cookie Settings"
            className="rounded-xl border border-burgundy bg-paper px-6 py-3 text-sm font-semibold text-burgundy hover:bg-burgundy-soft transition-colors cursor-pointer"
          />
        )}
      </div>
    </article>
  );
}
