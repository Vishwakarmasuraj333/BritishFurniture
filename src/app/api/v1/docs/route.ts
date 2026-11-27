import { NextResponse } from "next/server";

export async function GET() {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: "British Furniture E-Commerce & Admin REST API",
      version: "1.0.0",
      description:
        "Versioned REST API powering the British Furniture storefront, checkout, customer accounts, and role-based admin panel.",
    },
    servers: [{ url: "/api/v1", description: "Version 1 API" }],
    paths: {
      "/health": { get: { summary: "Database & service health check" } },
      "/auth/register": { post: { summary: "Register customer account" } },
      "/auth/login": { post: { summary: "Authenticate customer or staff session" } },
      "/auth/logout": { post: { summary: "Revoke current session" } },
      "/auth/me": {
        get: { summary: "Fetch current session user" },
        patch: { summary: "Update current user profile" },
      },
      "/auth/verify-email": { get: { summary: "Verify customer email token" } },
      "/auth/forgot-password": { post: { summary: "Request password reset link" } },
      "/auth/reset-password": { post: { summary: "Complete password reset" } },
      "/products": { get: { summary: "Query published products with filters, sorting, pagination" } },
      "/products/{slug}": { get: { summary: "Fetch single product detail, variants, specs, reviews" } },
      "/categories": { get: { summary: "Fetch navigation category tree" } },
      "/search": { get: { summary: "Search products & categories by name, SKU, or description" } },
      "/cart": {
        get: { summary: "Fetch server-calculated basket summary" },
        post: { summary: "Apply or remove promotional coupon" },
      },
      "/cart/items": { post: { summary: "Add product/variant to basket with stock validation" } },
      "/cart/items/{id}": {
        patch: { summary: "Update basket item quantity" },
        delete: { summary: "Remove item from basket" },
      },
      "/wishlist": {
        get: { summary: "Fetch wishlist items" },
        post: { summary: "Toggle product in wishlist" },
      },
      "/checkout": { post: { summary: "Create idempotent order, reserve stock, create payment intent" } },
      "/payments/webhook": { post: { summary: "Idempotent payment webhook reconciliation" } },
      "/orders": { get: { summary: "List customer orders or track guest order" } },
      "/orders/{id}": {
        get: { summary: "Fetch order details" },
        post: { summary: "Retry payment, cancel eligible order, or request return" },
      },
      "/enquiries": { post: { summary: "Submit contact, bespoke, installation, or special-order enquiry" } },
      "/newsletter": {
        post: { summary: "Subscribe or unsubscribe newsletter with consent tracking" },
      },
      "/admin/dashboard": { get: { summary: "Database-derived KPI metrics & operational alerts" } },
      "/admin/products": {
        get: { summary: "List all products (including drafts/archived)" },
        post: { summary: "Create product with SKU validation & initial inventory" },
      },
      "/admin/products/{id}": {
        patch: { summary: "Update product details or publishing status" },
        delete: { summary: "Archive product safely without breaking order history" },
      },
      "/admin/categories": {
        get: { summary: "List categories" },
        post: { summary: "Create category" },
      },
      "/admin/inventory": {
        get: { summary: "List SKU stock levels & movement history" },
        post: { summary: "Record transactional stock adjustment" },
      },
      "/admin/orders": {
        get: { summary: "Search and filter all orders" },
        patch: { summary: "Transition order status, record shipment, or process refund" },
      },
      "/admin/customers": {
        get: { summary: "Search customer accounts" },
        patch: { summary: "Suspend or reactivate customer account" },
      },
      "/admin/promotions": {
        get: { summary: "List coupons & promotions" },
        post: { summary: "Create promotion" },
      },
      "/admin/content": {
        get: { summary: "List banners, CMS pages, and reviews awaiting moderation" },
        post: { summary: "Create/update banners, CMS pages, or moderate reviews" },
      },
      "/admin/enquiries": {
        get: { summary: "List enquiries & newsletter subscribers" },
        patch: { summary: "Update enquiry status and internal notes" },
      },
      "/admin/staff": {
        get: { summary: "List staff accounts, roles, and audit logs" },
        patch: { summary: "Update staff role or status (Super Admin only)" },
      },
      "/admin/settings": {
        get: { summary: "Fetch store configuration settings" },
        patch: { summary: "Update store configuration settings" },
      },
    },
  };

  return NextResponse.json(spec);
}
