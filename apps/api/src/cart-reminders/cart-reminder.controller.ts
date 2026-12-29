import { Controller, Get, Post, UseGuards } from "@nestjs/common";
import { AdminGuard, RequireAdminPermissions } from "../admin/admin-auth.js";
import { CartReminderService } from "./cart-reminder.service.js";

@Controller("admin/cart-reminders")
@UseGuards(AdminGuard)
export class CartReminderController {
  constructor(private readonly reminders: CartReminderService) {}

  @Get()
  @RequireAdminPermissions("order:read")
  status() {
    return this.reminders.status();
  }

  @Post("run")
  @RequireAdminPermissions("order:write")
  run() {
    return this.reminders.runOnce();
  }
}
