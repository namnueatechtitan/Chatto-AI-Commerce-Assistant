import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import {
  effectivePermissions,
  permissionKeys,
  requireMerchantPermission,
} from "./merchant-permissions";
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
type Db = Prisma.TransactionClient;
@Injectable()
export class StaffManagementService {
  constructor(private readonly prisma: PrismaService) {}
  private async owner(db: Db, userId: string, merchantId: string) {
    const member = await requireMerchantPermission(
      db,
      userId,
      merchantId,
      "staff.manage",
    );
    const merchant = await db.merchant.findUniqueOrThrow({
      where: { id: merchantId },
    });
    if (
      member.role.name !== "Owner" ||
      !["ACTIVE", "TRIAL"].includes(merchant.status)
    )
      throw new ForbiddenException("Only Owner may manage Staff");
    return member;
  }
  private write<T>(
    userId: string,
    merchantId: string,
    action: (
      db: Db,
      owner: Awaited<ReturnType<StaffManagementService["owner"]>>,
    ) => Promise<T>,
  ) {
    return this.prisma.$transaction(
      async (db) => {
        await db.$executeRawUnsafe(
          "SELECT pg_advisory_xact_lock(hashtext($1))",
          "merchant-line:" + merchantId.toLowerCase(),
        );
        await db.$queryRaw`SELECT id FROM merchants WHERE id=${merchantId}::uuid FOR UPDATE`;
        return action(db, await this.owner(db, userId, merchantId));
      },
      { timeout: 12000, maxWait: 12000 },
    );
  }
  private audit(
    db: Db,
    merchantId: string,
    userId: string,
    action: string,
    target: string,
    values: Prisma.InputJsonObject = {},
  ) {
    return db.aiActionLog.create({
      data: {
        merchantId,
        actionType: action,
        status: "EXECUTED",
        inputJson: { actorUserId: userId, target, ...values },
      },
    });
  }
  async list(userId: string, merchantId: string) {
    return this.prisma.$transaction(
      async (db) => {
        await this.owner(db, userId, merchantId);
        const [members, invitations, merchant, role] = await Promise.all([
          db.merchantUser.findMany({
            where: { merchantId, status: "ACTIVE" },
            select: {
              id: true,
              status: true,
              role: { select: { name: true } },
              user: {
                select: { name: true, email: true, googlePictureUrl: true },
              },
            },
            orderBy: { createdAt: "asc" },
          }),
          db.staffInvitation.findMany({
            where: {
              merchantId,
              status: "PENDING",
              expiresAt: { gt: new Date() },
            },
            select: {
              id: true,
              email: true,
              expiresAt: true,
              createdAt: true,
              status: true,
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          }),
          db.merchant.findUniqueOrThrow({
            where: { id: merchantId },
            select: { staffPermissionRevision: true },
          }),
          db.role.findFirst({
            where: { name: "Staff", status: "active" },
            orderBy: { id: "asc" },
          }),
        ]);
        return {
          merchantId,
          members,
          invitations,
          permissions: await effectivePermissions(
            db,
            merchantId,
            role?.id ?? "00000000-0000-0000-0000-000000000000",
          ),
          revision: merchant.staffPermissionRevision,
          emailDeliveryAvailable: false,
          seatLimit: null,
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
  invite(userId: string, merchantId: string, value: unknown) {
    if (
      typeof value !== "string" ||
      value.length > 255 ||
      !/^\S+@[^\s@]+\.[^\s@]+$/.test(value.trim())
    )
      throw new BadRequestException("Invalid email");
    const email = value.trim().toLowerCase();
    return this.write(userId, merchantId, async (db) => {
      await db.staffInvitation.updateMany({
        where: {
          merchantId,
          status: "PENDING",
          expiresAt: { lte: new Date() },
        },
        data: { status: "EXPIRED" },
      });
      if (
        (await db.staffInvitation.count({
          where: {
            merchantId,
            createdAt: { gt: new Date(Date.now() - 3600000) },
          },
        })) >= 30
      )
        throw new ConflictException("Invitation rate limit");
      const user = await db.user.findFirst({
        where: {
          OR: [
            { googleVerifiedEmail: email },
            { email: { equals: email, mode: "insensitive" } },
          ],
        },
        select: { id: true },
      });
      if (
        user &&
        (await db.merchantUser.findFirst({
          where: {
            userId: user.id,
            status: "ACTIVE",
            OR: [{ merchantId }, { role: { name: "Staff" } }],
          },
        }))
      )
        throw new ConflictException("Existing active membership");
      if (
        await db.staffInvitation.findFirst({
          where: { merchantId, email, status: "PENDING" },
        })
      )
        throw new ConflictException("Invitation already pending");
      const token = randomBytes(32).toString("base64url"),
        expiresAt = new Date(Date.now() + 48 * 3600000);
      const invitation = await db.staffInvitation.create({
        data: {
          merchantId,
          email,
          tokenHash: hash(token),
          invitedById: userId,
          expiresAt,
        },
        select: { id: true, expiresAt: true },
      });
      await this.audit(db, merchantId, userId, "STAFF_INVITED", invitation.id);
      // The only plaintext return is to the authorized Owner, once; never log/store it.
      return { ...invitation, token, emailSent: false };
    });
  }
  revoke(userId: string, merchantId: string, id: string) {
    return this.write(userId, merchantId, async (db) => {
      const changed = await db.staffInvitation.updateMany({
        where: { merchantId, id, status: "PENDING" },
        data: { status: "REVOKED" },
      });
      if (!changed.count)
        throw new NotFoundException("Pending invitation not found");
      await this.audit(db, merchantId, userId, "STAFF_INVITATION_REVOKED", id);
      return { revoked: true };
    });
  }
  async inspect(token: unknown) {
    if (typeof token !== "string" || !/^[\w-]{43}$/.test(token))
      throw new NotFoundException("Invitation unavailable");
    const invitation = await this.prisma.staffInvitation.findFirst({
      where: {
        tokenHash: hash(token),
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
      select: { merchant: { select: { shopName: true } }, expiresAt: true },
    });
    if (!invitation) throw new NotFoundException("Invitation unavailable");
    return {
      shopName: invitation.merchant.shopName,
      expiresAt: invitation.expiresAt,
    };
  }
  async accept(userId: string, token: unknown) {
    if (typeof token !== "string" || !/^[\w-]{43}$/.test(token))
      throw new NotFoundException("Invitation unavailable");
    return this.prisma.$transaction(
      async (db) => {
        const target = await db.staffInvitation.findUnique({
          where: { tokenHash: hash(token) },
          select: { merchantId: true },
        });
        if (!target) throw new NotFoundException("Invitation unavailable");
        // Same order as revoke/remove/LINE/human delivery. Recheck after locks.
        await db.$executeRawUnsafe(
          "SELECT pg_advisory_xact_lock(hashtext($1))",
          "merchant-line:" + target.merchantId.toLowerCase(),
        );
        await db.$queryRaw`SELECT id FROM merchants WHERE id=${target.merchantId}::uuid FOR UPDATE`;
        await db.$queryRaw`SELECT id FROM users WHERE id=${userId}::uuid FOR UPDATE`;
        const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
        const invitation = await db.staffInvitation.findUnique({
          where: { tokenHash: hash(token) },
        });
        if (
          !invitation ||
          invitation.status !== "PENDING" ||
          invitation.expiresAt <= new Date()
        )
          throw new NotFoundException("Invitation unavailable");
        if (
          !user.googleId ||
          !user.googleVerifiedEmail ||
          user.status !== "ACTIVE" ||
          user.googleVerifiedEmail.toLowerCase() !== invitation.email
        )
          throw new ForbiddenException(
            "Sign in with the invited verified Google account",
          );
        const owner = await db.merchantUser.findFirst({
          where: {
            merchantId: invitation.merchantId,
            status: "ACTIVE",
            role: { name: "Owner", status: "active" },
            user: { status: "ACTIVE" },
            merchant: { status: { in: ["ACTIVE", "TRIAL"] } },
          },
        });
        if (!owner) throw new ConflictException("Store invitation unavailable");
        if (
          await db.merchantUser.findFirst({
            where: {
              userId,
              status: "ACTIVE",
              OR: [
                { merchantId: invitation.merchantId },
                { role: { name: "Staff" } },
              ],
            },
          })
        )
          throw new ConflictException("Staff may have only one active store");
        const role =
          (await db.role.findFirst({
            where: { name: "Staff", status: "active" },
            orderBy: { id: "asc" },
          })) ??
          (await db.role.upsert({
            where: { id: "586e8304-5dab-45a8-a546-749c109e0158" },
            update: {},
            create: {
              id: "586e8304-5dab-45a8-a546-749c109e0158",
              name: "Staff",
              status: "active",
            },
          }));
        if (role.name !== "Staff" || role.status !== "active")
          throw new ConflictException("Staff role unavailable");
        const changed = await db.staffInvitation.updateMany({
          where: {
            id: invitation.id,
            status: "PENDING",
            expiresAt: { gt: new Date() },
          },
          data: { status: "ACCEPTED", acceptedById: userId },
        });
        if (changed.count !== 1)
          throw new ConflictException("Invitation already used");
        await db.merchantUser.upsert({
          where: {
            merchantId_userId: { merchantId: invitation.merchantId, userId },
          },
          update: { roleId: role.id, status: "ACTIVE" },
          create: {
            merchantId: invitation.merchantId,
            userId,
            roleId: role.id,
          },
        });
        await this.audit(
          db,
          invitation.merchantId,
          userId,
          "STAFF_INVITATION_ACCEPTED",
          invitation.id,
        );
        return { merchantId: invitation.merchantId };
      },
      { timeout: 12000, maxWait: 12000 },
    );
  }
  remove(userId: string, merchantId: string, id: string) {
    return this.write(userId, merchantId, async (db, owner) => {
      await db.$queryRaw`SELECT id FROM merchant_users WHERE id=${id}::uuid AND merchant_id=${merchantId}::uuid FOR UPDATE`;
      const member = await db.merchantUser.findFirst({
        where: { id, merchantId, status: "ACTIVE" },
        include: { role: true },
      });
      if (!member) throw new NotFoundException("Staff not found");
      if (member.role.name !== "Staff")
        throw new ForbiddenException("Owner cannot be removed");
      await db.merchantUser.update({
        where: { id },
        data: { status: "SUSPENDED" },
      });
      await db.conversation.updateMany({
        where: { merchantId, assignedStaffId: id },
        data: { assignedStaffId: owner.id, controlRevision: { increment: 1 } },
      });
      await db.handoverTicket.updateMany({
        where: {
          merchantId,
          assignedMerchantUserId: id,
          status: { in: ["OPEN", "ASSIGNED", "IN_PROGRESS"] },
        },
        data: { assignedMerchantUserId: owner.id },
      });
      await this.audit(db, merchantId, userId, "STAFF_REMOVED", id, {
        assignedTo: owner.id,
      });
      return { removed: true };
    });
  }
  permissions(
    userId: string,
    merchantId: string,
    revision: number,
    value: unknown,
  ) {
    if (
      !Number.isSafeInteger(revision) ||
      revision < 0 ||
      !value ||
      typeof value !== "object" ||
      Array.isArray(value)
    )
      throw new BadRequestException("Invalid permission configuration");
    const input = value as Record<string, unknown>;
    if (
      Object.keys(input).length !== permissionKeys.length ||
      permissionKeys.some((key) => typeof input[key] !== "boolean") ||
      permissionKeys.slice(3).some((key) => input[key] !== false)
    )
      throw new BadRequestException("Sensitive capabilities remain Owner-only");
    return this.write(userId, merchantId, async (db) => {
      const changed = await db.merchant.updateMany({
        where: { id: merchantId, staffPermissionRevision: revision },
        data: {
          staffPermissions: input as Record<string, boolean>,
          staffPermissionRevision: { increment: 1 },
        },
      });
      if (changed.count !== 1)
        throw new ConflictException("Permissions changed; reload");
      await this.audit(
        db,
        merchantId,
        userId,
        "STAFF_PERMISSIONS_UPDATED",
        merchantId,
        {
          permissions: input as Record<string, boolean>,
          revision: revision + 1,
        },
      );
      return { saved: true };
    });
  }
}
