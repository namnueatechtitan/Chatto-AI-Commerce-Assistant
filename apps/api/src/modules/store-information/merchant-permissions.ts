import { ForbiddenException, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
// Canonical keys on the existing Permission/RolePermission contract.
// Tenant role-level values override global defaults; per-user overrides stay unused.
export const permissionKeys = [
  "chat.manage",
  "products.manage",
  "orders.read",
  "store.edit",
  "ai.configure",
  "line.configure",
  "staff.manage",
  "billing.manage",
] as const;
export type MerchantPermission = (typeof permissionKeys)[number];
export const defaultStaffPermissions: Record<string, boolean> =
  Object.fromEntries(permissionKeys.map((key, index) => [key, index < 3]));
export async function effectivePermissions(
  db: Prisma.TransactionClient,
  merchantId: string,
  roleId: string,
) {
  const merchant = await db.merchant.findUnique({
    where: { id: merchantId },
    select: { staffPermissions: true },
  });
  if (
    merchant?.staffPermissions &&
    typeof merchant.staffPermissions === "object" &&
    !Array.isArray(merchant.staffPermissions)
  )
    return Object.fromEntries(
      permissionKeys.map((key, index) => [
        key,
        index < 3 &&
          (merchant.staffPermissions as Record<string, unknown>)[key] === true,
      ]),
    );
  const configured = await db.rolePermission.findMany({
    where: { roleId },
    select: { permission: { select: { key: true } } },
  });
  return configured.length
    ? Object.fromEntries(
        permissionKeys.map((key, index) => [
          key,
          index < 3 && configured.some((row) => row.permission.key === key),
        ]),
      )
    : { ...defaultStaffPermissions };
}
export async function requireMerchantPermission(
  db: Prisma.TransactionClient,
  userId: string,
  merchantId: string,
  key: MerchantPermission,
) {
  const member = await db.merchantUser.findUnique({
    where: { merchantId_userId: { merchantId, userId } },
    include: { role: true, user: { select: { status: true } } },
  });
  if (
    !member ||
    member.status !== "ACTIVE" ||
    member.user.status !== "ACTIVE" ||
    member.role.status !== "active"
  )
    throw new NotFoundException("Merchant not found");
  if (
    member.role.name !== "Owner" &&
    (member.role.name !== "Staff" ||
      permissionKeys.slice(3).includes(key) ||
      !(await effectivePermissions(db, merchantId, member.roleId))[key])
  )
    throw new ForbiddenException("Merchant permission denied");
  return member;
}
