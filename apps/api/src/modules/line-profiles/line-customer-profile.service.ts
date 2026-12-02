import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CredentialCipherService } from "../../security/credential-cipher.service";
import { LineProfileUnavailable, LineProviderAdapter } from "../merchant-line/line-provider.adapter";

export interface ProfileIdentity { merchantId: string; channelId: string; customerId: string }
const DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class LineCustomerProfileService implements OnModuleDestroy {
  private readonly pending = new Map<string, ProfileIdentity>();
  private readonly running = new Set<string>();
  private stopped = false;
  constructor(private readonly prisma: PrismaService, private readonly cipher: CredentialCipherService,
    private readonly provider: LineProviderAdapter) {}

  // Best effort, bounded and separate from webhook transactions / AI delivery.
  // A persisted lease and retry deadline also deduplicate across API processes.
  schedule(identity: ProfileIdentity): void {
    if (this.stopped || this.pending.size >= 100 || this.running.has(identity.customerId)) return;
    this.pending.set(identity.customerId, identity);
    this.drain();
  }

  private drain(): void {
    while (!this.stopped && this.running.size < 3 && this.pending.size) {
      const [key, identity] = this.pending.entries().next().value!;
      this.pending.delete(key);
      this.running.add(key);
      void this.refresh(identity).catch(() => undefined).finally(() => {
        this.running.delete(key);
        this.drain();
      });
    }
  }

  async refresh(identity: ProfileIdentity): Promise<void> {
    const scope = { id: identity.customerId, merchantId: identity.merchantId, channelId: identity.channelId };
    const customer = await this.prisma.customer.findFirst({ where: scope, select: {
      externalUserId: true, profileRefreshFailures: true, channel: { select: {
        id: true, merchantId: true, credentialRevision: true, status: true, isConnected: true,
        credentialsVerifiedAt: true, accessTokenEncrypted: true, platform: { select: { code: true } },
      } },
    } });
    const channel = customer?.channel;
    if (!customer || !/^U[0-9a-f]{32}$/.test(customer.externalUserId) || !channel ||
        channel.merchantId !== identity.merchantId || channel.platform.code.toLowerCase() !== "line" ||
        channel.status !== "CONNECTED" || !channel.isConnected || !channel.credentialsVerifiedAt ||
        !channel.accessTokenEncrypted) return;
    const now = new Date(), lease = new Date(now.getTime() + 120000);
    const claimed = await this.prisma.customer.updateMany({ where: { ...scope,
      OR: [{ profileRefreshAfter: null }, { profileRefreshAfter: { lte: now } }],
    }, data: { profileRefreshAfter: lease } });
    if (claimed.count !== 1) return;
    const ownedLease = { ...scope, profileRefreshAfter: lease, channel: {
      merchantId: identity.merchantId, credentialRevision: channel.credentialRevision,
      status: "CONNECTED" as const, isConnected: true,
    } };
    try {
      const token = this.cipher.decrypt(channel.accessTokenEncrypted, {
        merchantId: identity.merchantId, channelId: identity.channelId, field: "channelAccessToken",
      });
      const profile = await this.provider.customerProfile(token, customer.externalUserId);
      const completedAt = new Date();
      await this.prisma.customer.updateMany({ where: ownedLease, data: {
        displayName: profile.displayName, profilePictureUrl: profile.pictureUrl,
        profileUpdatedAt: completedAt, profileRefreshAfter: new Date(completedAt.getTime() + DAY),
        profileRefreshFailures: 0,
      } });
    } catch (error) {
      const failures = Math.min(customer.profileRefreshFailures + 1, 10);
      const status = error instanceof LineProfileUnavailable ? error.statusCode : undefined;
      const minimum = status === 404 || status === 403 ? DAY : status === 401 ? 3600000 : status === 429 ? 900000 : 60000;
      const delay = Math.min(DAY, Math.max(minimum, 60000 * 2 ** (failures - 1)));
      await this.prisma.customer.updateMany({ where: ownedLease, data: {
        profileRefreshAfter: new Date(Date.now() + delay), profileRefreshFailures: failures,
      } });
      // Preserve cached data. Never log provider bodies, user identities or tokens.
    }
  }

  onModuleDestroy(): void { this.stopped = true; this.pending.clear(); }
}
