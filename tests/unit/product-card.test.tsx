import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProductCard } from "@/components/storefront/ProductCard";

const mockAddToCart = vi.fn().mockResolvedValue(true);
const mockToggleWishlist = vi.fn().mockResolvedValue(undefined);

vi.mock("@/components/providers/StoreProvider", () => ({
  useStore: () => ({
    addToCart: mockAddToCart,
    toggleWishlist: mockToggleWishlist,
    wishlistProductIds: [],
  }),
}));

describe("ProductCard Component", () => {
  it("renders GBP price, valid sale savings, and active Add to Basket button", () => {
    render(
      <ProductCard
        product={{
          id: "prod_1",
          slug: "nola-chair",
          name: "Nola Executive Chair",
          sku: "BF-NOLA-1",
          pricePence: 34900,
          compareAtPricePence: 41900,
          availableStock: 10,
          category: { name: "Executive Chairs", slug: "executive-chairs" },
          images: [{ url: "/images/catalog/op000225_1.jpg", altText: "Nola Chair" }],
        }}
      />
    );

    expect(screen.getByText("Nola Executive Chair")).toBeInTheDocument();
    expect(screen.getByText("£349.00")).toBeInTheDocument();
    expect(screen.getByText("£419.00")).toBeInTheDocument();
    expect(screen.getByText("Save 17%")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add to basket/i })).toBeEnabled();
  });

  it("disables Add to Basket when out of stock", () => {
    render(
      <ProductCard
        product={{
          id: "prod_2",
          slug: "out-chair",
          name: "Out of Stock Chair",
          sku: "BF-OUT-1",
          pricePence: 29900,
          compareAtPricePence: null,
          availableStock: 0,
          images: [],
        }}
      />
    );

    expect(screen.getByRole("button", { name: /^Out of Stock$/i })).toBeDisabled();
  });
});
