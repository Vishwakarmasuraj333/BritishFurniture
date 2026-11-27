import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getProductBySlug } from "@/server/services/catalogue.service";
import { getStoreConfig } from "@/server/services/settings.service";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";
import { ProductCard } from "@/components/storefront/ProductCard";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product Not Found" };

  return {
    title: product.seoTitle ?? product.name,
    description:
      product.seoDescription ??
      product.shortDescription ??
      `Order ${product.name} from British Furniture.`,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.name,
      description: product.shortDescription ?? undefined,
      images: product.images[0]?.url ? [{ url: product.images[0].url }] : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, config] = await Promise.all([
    getProductBySlug(slug),
    getStoreConfig(),
  ]);

  if (!product) {
    notFound();
  }

  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    description: product.shortDescription ?? product.description ?? undefined,
    image: product.images.map((i) => i.url),
    offers: {
      "@type": "Offer",
      priceCurrency: "GBP",
      price: (product.pricePence / 100).toFixed(2),
      availability:
        product.status === "DISCONTINUED"
          ? "https://schema.org/Discontinued"
          : product.availableStock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    },
  };

  const serializedProduct = {
    ...product,
    reviews: product.reviews.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }}
      />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="text-xs text-stone flex flex-wrap items-center gap-2 mb-6">
        <Link href="/" className="hover:text-burgundy">
          Home
        </Link>
        <span>/</span>
        {product.category.parent && (
          <>
            <Link
              href={`/categories/${product.category.parent.slug}`}
              className="hover:text-burgundy"
            >
              {product.category.parent.name}
            </Link>
            <span>/</span>
          </>
        )}
        <Link
          href={`/categories/${product.category.slug}`}
          className="hover:text-burgundy"
        >
          {product.category.name}
        </Link>
        <span>/</span>
        <span className="text-charcoal font-medium truncate max-w-xs sm:max-w-md">
          {product.name}
        </span>
      </nav>

      <ProductDetailClient
        product={serializedProduct}
        freeDeliveryThresholdPence={config.freeDeliveryThresholdPence}
        returnWindowDays={config.returnWindowDays}
      />

      {product.related.length > 0 && (
        <section className="mt-16 pt-10 border-t border-border">
          <h2 className="font-serif text-2xl font-semibold text-charcoal mb-6">
            Related Furniture in {product.category.name}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {product.related.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
