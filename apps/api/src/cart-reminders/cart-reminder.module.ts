import { Module } from "@nestjs/common";
import { AdminSecurityModule } from "../admin/admin-security.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { CartReminderController } from "./cart-reminder.controller.js";
import { CartReminderSender } from "./cart-reminder.sender.js";
import { CartReminderService } from "./cart-reminder.service.js";
import { CartReminderStore } from "./cart-reminder.store.js";

@Module({
  imports: [PrismaModule, AdminSecurityModule],
  controllers: [CartReminderController],
  providers: [CartReminderStore, CartReminderSender, CartReminderService],
  exports: [CartReminderService],
})
export class CartReminderModule {}
