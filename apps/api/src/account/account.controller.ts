import { Body, Controller, Get, Header, Headers, HttpException, HttpStatus, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { SupabaseAuthService } from "../auth/supabase-auth.service.js";
import { AccountService } from "./account.service.js";

@Controller("account")
export class AccountController {
  private readonly guestTrackRate = new Map<string, number[]>();

  constructor(
    private readonly auth: SupabaseAuthService,
    private readonly account: AccountService,
  ) {}

  @Get("orders")
  async orders(@Headers("authorization") authorization?: string) {
    const user = await this.auth.requireUser(authorization);
    return this.account.orders(user);
  }

  @Get("orders/:orderNumber")
  async order(
    @Headers("authorization") authorization: string | undefined,
    @Param("orderNumber") orderNumber: string,
  ) {
    const user = await this.auth.requireUser(authorization);
    return this.account.order(user, orderNumber);
  }

  @Get("orders/:orderNumber/tracking")
  @Header("Cache-Control", "private, no-store")
  async orderTracking(
    @Headers("authorization") authorization: string | undefined,
    @Param("orderNumber") orderNumber: string,
    @Query("awb") awb?: string,
  ) {
    const user = await this.auth.requireUser(authorization);
    return this.account.trackOrder(user, orderNumber, awb);
  }

  @Post("track-order")
  @Header("Cache-Control", "private, no-store")
  async trackGuestOrder(
    @Body() body: { orderNumber?: unknown; contact?: unknown; awb?: unknown },
    @Req() request?: any,
  ) {
    const now = Date.now();
    const clientKey = String(request?.ip ?? request?.headers?.["x-forwarded-for"] ?? "unknown").split(",")[0].trim();
    const recent = (this.guestTrackRate.get(clientKey) ?? []).filter((time) => now - time < 60_000);
    if (recent.length >= 20) {
      throw new HttpException("Too many tracking checks. Please wait a minute and try again.", HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(now);
    this.guestTrackRate.set(clientKey, recent);
    if (this.guestTrackRate.size > 1000) {
      for (const [key, entries] of this.guestTrackRate) {
        if (!entries.some((time) => now - time < 60_000)) this.guestTrackRate.delete(key);
      }
    }
    return this.account.trackGuestOrder(body ?? {});
  }

  @Post("orders/:orderNumber/items/:orderItemId/review")
  async submitReview(
    @Headers("authorization") authorization: string | undefined,
    @Param("orderNumber") orderNumber: string,
    @Param("orderItemId") orderItemId: string,
    @Body() body: { rating?: unknown; title?: unknown; body?: unknown; media?: unknown },
  ) {
    const user = await this.auth.requireUser(authorization);
    return this.account.submitReview(user, orderNumber, orderItemId, body ?? {});
  }

  @Post("orders/:orderNumber/cancel")
  async cancelOrder(
    @Headers("authorization") authorization: string | undefined,
    @Param("orderNumber") orderNumber: string,
    @Body() body?: { reason?: unknown },
  ) {
    const user = await this.auth.requireUser(authorization);
    return this.account.cancelOrder(user, orderNumber, body ?? {});
  }

  @Patch("orders/:orderNumber/returns/:requestId/cancel")
  async cancelReturnRequest(
    @Headers("authorization") authorization: string | undefined,
    @Param("orderNumber") orderNumber: string,
    @Param("requestId") requestId: string,
  ) {
    const user = await this.auth.requireUser(authorization);
    return this.account.cancelReturnRequest(user, orderNumber, requestId);
  }

  @Post("orders/:orderNumber/returns")
  async createReturnRequest(
    @Headers("authorization") authorization: string | undefined,
    @Param("orderNumber") orderNumber: string,
    @Body() body: {
      orderItemId?: unknown;
      type?: unknown;
      reason?: unknown;
      quantity?: unknown;
      refundDestination?: unknown;
      requestedSize?: unknown;
      detail?: unknown;
    },
  ) {
    const user = await this.auth.requireUser(authorization);
    return this.account.createReturnRequest(user, orderNumber, body);
  }
}
