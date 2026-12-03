import { Module } from "@nestjs/common";
import { AuthModule } from "../../auth/auth.module";
import { MerchantsModule } from "../merchants.module";
import { StoreInformationController } from "./store-information.controller";
import { StoreInformationService } from "./store-information.service";
import { StaffManagementController, StaffInvitationController } from "./staff-management.controller";
import { StaffManagementService } from "./staff-management.service";
@Module({ imports: [AuthModule, MerchantsModule], controllers: [StoreInformationController,StaffManagementController,StaffInvitationController], providers: [StoreInformationService,StaffManagementService], exports: [StoreInformationService] })
export class StoreInformationModule {}
