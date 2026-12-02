import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { CredentialEncryptionModule } from "../../security/credential-encryption.module";
import { LineProviderAdapter } from "../merchant-line/line-provider.adapter";
import { LineCustomerProfileService } from "./line-customer-profile.service";

@Module({
  imports: [PrismaModule, CredentialEncryptionModule],
  providers: [LineCustomerProfileService, { provide: LineProviderAdapter, useFactory: () => new LineProviderAdapter() }],
  exports: [LineCustomerProfileService],
})
export class LineProfilesModule {}
