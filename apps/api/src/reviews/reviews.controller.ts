import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ReviewsService } from "./reviews.service.js";

@Controller("reviews")
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get("featured")
  featured(@Query("limit") limit?: string) {
    const parsed = limit === undefined ? undefined : Number(limit);
    return this.reviews.featuredReviews(parsed);
  }

  @Get("invitations/:token")
  invitation(@Param("token") token: string) {
    return this.reviews.invitation(token);
  }

  @Post("invitations/:token")
  submit(
    @Param("token") token: string,
    @Body() body: {
      orderItemId?: string;
      rating?: number;
      title?: string;
      body?: string;
      reviewerName?: string;
      media?: unknown;
    },
  ) {
    return this.reviews.submit(token, body ?? {});
  }

  @Get("products/:productId")
  productReviews(@Param("productId") productId: string) {
    return this.reviews.productReviews(productId);
  }
}
