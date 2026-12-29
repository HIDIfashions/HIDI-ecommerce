import { Body, Controller, Delete, Get, Headers, Param, Patch, Post } from "@nestjs/common";
import { SupabaseAuthService, type VerifiedAuthUser } from "../auth/supabase-auth.service.js";
import { CartsService } from "./carts.service.js";

@Controller("carts")
export class CartsController {
  constructor(private readonly carts: CartsService, private readonly auth: SupabaseAuthService) {}

  private async optionalUser(authorization?: string): Promise<VerifiedAuthUser | null> {
    if (!authorization?.startsWith("Bearer ")) return null;
    try { return await this.auth.requireUser(authorization); }
    catch { return null; }
  }

  @Get(":sessionId")
  async get(@Param("sessionId") sessionId: string, @Headers("authorization") authorization?: string) {
    return this.carts.get(sessionId, await this.optionalUser(authorization));
  }

  @Post(":sessionId/items")
  async add(
    @Param("sessionId") sessionId: string,
    @Body() body: { variantId?: string; quantity?: number },
    @Headers("authorization") authorization?: string,
  ) {
    return this.carts.addItem(sessionId, body.variantId ?? "", body.quantity ?? 1, await this.optionalUser(authorization));
  }

  @Patch(":sessionId/items/:itemId")
  async update(
    @Param("sessionId") sessionId: string,
    @Param("itemId") itemId: string,
    @Body() body: { quantity?: number; variantId?: string },
    @Headers("authorization") authorization?: string,
  ) {
    const user = await this.optionalUser(authorization);
    if (body.variantId !== undefined) return this.carts.changeSize(sessionId, itemId, body.variantId, body.quantity, user);
    return this.carts.updateItem(sessionId, itemId, body.quantity ?? 1, user);
  }

  @Delete(":sessionId/items/:itemId")
  async remove(
    @Param("sessionId") sessionId: string,
    @Param("itemId") itemId: string,
    @Headers("authorization") authorization?: string,
  ) {
    return this.carts.removeItem(sessionId, itemId, await this.optionalUser(authorization));
  }
}
