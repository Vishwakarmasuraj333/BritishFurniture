import { StaffRoleCode } from "@prisma/client";

export const PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard:view",
  PRODUCTS_READ: "products:read",
  PRODUCTS_WRITE: "products:write",
  CATEGORIES_READ: "categories:read",
  CATEGORIES_WRITE: "categories:write",
  INVENTORY_READ: "inventory:read",
  INVENTORY_WRITE: "inventory:write",
  ORDERS_READ: "orders:read",
  ORDERS_WRITE: "orders:write",
  ORDERS_REFUND: "orders:refund",
  CUSTOMERS_READ: "customers:read",
  CUSTOMERS_WRITE: "customers:write",
  PROMOTIONS_READ: "promotions:read",
  PROMOTIONS_WRITE: "promotions:write",
  CONTENT_READ: "content:read",
  CONTENT_WRITE: "content:write",
  REVIEWS_MODERATE: "reviews:moderate",
  ENQUIRIES_READ: "enquiries:read",
  ENQUIRIES_WRITE: "enquiries:write",
  NEWSLETTER_READ: "newsletter:read",
  NEWSLETTER_WRITE: "newsletter:write",
  STAFF_READ: "staff:read",
  STAFF_WRITE: "staff:write",
  SETTINGS_READ: "settings:read",
  SETTINGS_WRITE: "settings:write",
  AUDIT_READ: "audit:read",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: PermissionKey[] = Object.values(PERMISSIONS);

export const ROLE_PERMISSION_MATRIX: Record<StaffRoleCode, PermissionKey[]> = {
  CUSTOMER: [],
  SUPER_ADMIN: [...ALL_PERMISSIONS],
  ADMIN: ALL_PERMISSIONS.filter((p) => p !== PERMISSIONS.STAFF_WRITE),
  CATALOGUE_MANAGER: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PRODUCTS_READ,
    PERMISSIONS.PRODUCTS_WRITE,
    PERMISSIONS.CATEGORIES_READ,
    PERMISSIONS.CATEGORIES_WRITE,
    PERMISSIONS.INVENTORY_READ,
    PERMISSIONS.INVENTORY_WRITE,
  ],
  ORDER_MANAGER: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ORDERS_READ,
    PERMISSIONS.ORDERS_WRITE,
    PERMISSIONS.ORDERS_REFUND,
    PERMISSIONS.CUSTOMERS_READ,
    PERMISSIONS.INVENTORY_READ,
  ],
  CUSTOMER_SUPPORT: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ORDERS_READ,
    PERMISSIONS.CUSTOMERS_READ,
    PERMISSIONS.ENQUIRIES_READ,
    PERMISSIONS.ENQUIRIES_WRITE,
    PERMISSIONS.REVIEWS_MODERATE,
  ],
  CONTENT_MANAGER: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.CONTENT_READ,
    PERMISSIONS.CONTENT_WRITE,
    PERMISSIONS.PROMOTIONS_READ,
    PERMISSIONS.PROMOTIONS_WRITE,
    PERMISSIONS.NEWSLETTER_READ,
    PERMISSIONS.REVIEWS_MODERATE,
  ],
};

export const ADMIN_ROLES: StaffRoleCode[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "CATALOGUE_MANAGER",
  "ORDER_MANAGER",
  "CUSTOMER_SUPPORT",
  "CONTENT_MANAGER",
];

export function isStaffRole(role: StaffRoleCode): boolean {
  return ADMIN_ROLES.includes(role);
}

export function roleHasPermission(
  role: StaffRoleCode,
  permission: PermissionKey,
  explicitPermissions?: string[]
): boolean {
  if (explicitPermissions && explicitPermissions.length > 0) {
    return explicitPermissions.includes(permission);
  }
  return ROLE_PERMISSION_MATRIX[role]?.includes(permission) ?? false;
}
