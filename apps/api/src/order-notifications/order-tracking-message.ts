import {
  escapeHtml,
  money,
  orderAddress,
  recipient,
  type NotificationChannel,
  type NotificationOrder,
} from "./order-message.js";

export type TrackingStage =
  | "COD_CONFIRMED"
  | "ORDER_PACKED"
  | "ORDER_SHIPPED"
  | "OUT_FOR_DELIVERY"
  | "ORDER_DELIVERED";

export type TrackingOrder = NotificationOrder & {
  paymentProvider?: string | null;
  paymentStatus?: string | null;
  shipmentProvider?: string | null;
  awb?: string | null;
  trackingUrl?: string | null;
  location?: string | null;
  shippedAt?: Date | null;
  deliveredAt?: Date | null;
  whatsappOptIn?: boolean;
};

function oneLine(value: string | null | undefined, max = 120): string {
  return String(value ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, max);
}

export function safeTrackingUrl(value: string | null | undefined): string | null {
  const raw = oneLine(value, 500);
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function hidiOrderTrackUrl(orderNumber: string): string {
  return `https://hidiindia.com/track?order=${encodeURIComponent(oneLine(orderNumber, 64))}`;
}

export function trackingRecipient(order: TrackingOrder, channel: NotificationChannel): string | null {
  return recipient(order, channel);
}

type StageCopy = {
  eyebrow: string;
  headline: string;
  lead: string;
  subjectPrefix: string;
  shortStatus: string;
  closingNote: string;
};

function stageCopy(stage: TrackingStage, order: TrackingOrder): StageCopy {
  const orderNumber = oneLine(order.orderNumber, 40) || "order";
  const awb = oneLine(order.awb, 64);
  const courier = oneLine(order.shipmentProvider, 40) || "Delhivery";
  const location = oneLine(order.location, 80);

  switch (stage) {
    case "COD_CONFIRMED":
      return {
        eyebrow: "ORDER CONFIRMED · CASH ON DELIVERY",
        headline: "Your HIDI order is confirmed",
        lead: `We’ve received your Cash on Delivery order ${orderNumber}. Please keep ${money(order.totalPaise)} ready at delivery. We’ll message you again as soon as it is packed and dispatched.`,
        subjectPrefix: `HIDI order ${orderNumber} confirmed (Cash on Delivery)`,
        shortStatus: "Order confirmed (Cash on Delivery)",
        closingNote: "You can check live order progress anytime from your HIDI tracking page.",
      };
    case "ORDER_PACKED":
      return {
        eyebrow: "PACKING COMPLETE",
        headline: "Your order has been packed",
        lead: `Your HIDI order ${orderNumber} has passed quality check and is carefully packed, ready for courier handover.`,
        subjectPrefix: `HIDI order ${orderNumber} is packed and ready to ship`,
        shortStatus: "Packed and ready for dispatch",
        closingNote: "We’ll share your tracking number as soon as the parcel is picked up.",
      };
    case "ORDER_SHIPPED":
      return {
        eyebrow: "DISPATCHED · ON THE WAY",
        headline: "Your HIDI order has shipped",
        lead: awb
          ? `Your HIDI order ${orderNumber} has been dispatched via ${courier} with AWB ${awb}.`
          : `Your HIDI order ${orderNumber} has been dispatched via ${courier}.`,
        subjectPrefix: `Your HIDI order ${orderNumber} has shipped`,
        shortStatus: awb ? `Shipped via ${courier} (${awb})` : `Shipped via ${courier}`,
        closingNote: "Live courier scan updates may take a few hours to appear after pickup.",
      };
    case "OUT_FOR_DELIVERY":
      return {
        eyebrow: "ARRIVING TODAY",
        headline: "Your HIDI parcel is out for delivery",
        lead: location
          ? `Great news — your HIDI order ${orderNumber} is out for delivery from ${location}${awb ? ` (AWB ${awb})` : ""}.`
          : `Great news — your HIDI order ${orderNumber} is out for delivery today${awb ? ` (AWB ${awb})` : ""}.`,
        subjectPrefix: `Out for delivery: HIDI order ${orderNumber}`,
        shortStatus: "Out for delivery",
        closingNote: order.paymentProvider === "COD" && order.paymentStatus !== "CAPTURED"
          ? `This is a Cash on Delivery parcel — please keep ${money(order.totalPaise)} ready.`
          : "Please ensure someone is available at the delivery address to receive your parcel.",
      };
    case "ORDER_DELIVERED":
      return {
        eyebrow: "DELIVERED",
        headline: "Your HIDI order has been delivered",
        lead: `Your HIDI order ${orderNumber} has been delivered${awb ? ` (${courier} AWB ${awb})` : ""}. We hope you love wearing it.`,
        subjectPrefix: `Delivered: HIDI order ${orderNumber}`,
        shortStatus: "Delivered",
        closingNote: "Need help with fit, care, or an exchange? Reach us anytime on WhatsApp or visit your HIDI account.",
      };
  }
}

export function trackingMessage(order: TrackingOrder, stage: TrackingStage) {
  const address = orderAddress(order);
  const firstName = oneLine(String(address.firstName || "Customer"), 40) || "Customer";
  const orderNumber = oneLine(order.orderNumber, 40) || "HIDI";
  const copy = stageCopy(stage, order);
  const courier = oneLine(order.shipmentProvider, 40) || (order.awb ? "Delhivery" : "");
  const awb = oneLine(order.awb, 64);
  const courierUrl = safeTrackingUrl(order.trackingUrl);
  const hidiTrackUrl = hidiOrderTrackUrl(orderNumber);

  const itemsText = order.items.map((item) => {
    const variant = [oneLine(item.size, 20), oneLine(item.color, 30)].filter(Boolean).join(" / ");
    return `${oneLine(item.productName, 80)}${variant ? ` (${variant})` : ""} × ${item.quantity}`;
  });
  const addressText = [address.firstName, address.lastName, address.line1, address.line2, address.city, address.state, address.postalCode]
    .map((v) => oneLine(typeof v === "string" ? v : String(v ?? ""), 80))
    .filter(Boolean)
    .join(", ");

  const isCodPending = order.paymentProvider === "COD" && order.paymentStatus !== "CAPTURED";
  const paymentSummary = isCodPending
    ? `Amount due on delivery (COD): ${money(order.totalPaise)}`
    : `Order total (${order.paymentProvider === "COD" ? "COD collected" : "Paid"}): ${money(order.totalPaise)}`;

  const trackingDetailsText = [
    courier ? `Courier: ${courier}` : null,
    awb ? `AWB / Tracking ID: ${awb}` : null,
    `Track on HIDI: ${hidiTrackUrl}`,
    courierUrl ? `Courier tracking link: ${courierUrl}` : null,
  ].filter(Boolean);

  const text = [
    `Hi ${firstName},`,
    "",
    copy.lead,
    "",
    ...trackingDetailsText,
    ...(trackingDetailsText.length ? [""] : []),
    ...(itemsText.length ? ["Items:", ...itemsText.map((line) => `- ${line}`), ""] : []),
    paymentSummary,
    ...(addressText ? [`Delivery address: ${addressText}`, ""] : [""]),
    copy.closingNote,
    "",
    "— HIDI (hidiindia.com)",
  ].join("\n");

  const itemsHtml = itemsText
    .map((line) => `<li style="margin:4px 0;color:#41191c;">${escapeHtml(line)}</li>`)
    .join("");
  const awbBlock = courier || awb
    ? `<div style="margin:16px 0;padding:14px 16px;background:#fbf6f2;border:1px solid #e6d8cc;border-radius:10px;">
        ${courier ? `<p style="margin:0 0 4px;font-size:13px;color:#6e4742;"><strong>Courier:</strong> ${escapeHtml(courier)}</p>` : ""}
        ${awb ? `<p style="margin:0;font-size:13px;color:#6e4742;"><strong>AWB / Tracking ID:</strong> <span style="font-family:monospace;color:#591d20;">${escapeHtml(awb)}</span></p>` : ""}
      </div>`
    : "";
  const courierLinkHtml = courierUrl
    ? `<p style="margin:10px 0 0;font-size:13px;"><a href="${escapeHtml(courierUrl)}" style="color:#591d20;text-decoration:underline;">Open courier tracking page</a></p>`
    : "";

  const html = `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#f7f3ed;font-family:Georgia,'Times New Roman',serif;color:#2b1517;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e6d8cc;border-radius:14px;overflow:hidden;">
    <div style="background:#591d20;color:#fbf6f2;padding:18px 24px;">
      <p style="margin:0;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#e6c99b;">${escapeHtml(copy.eyebrow)}</p>
      <h1 style="margin:6px 0 0;font-size:22px;font-weight:500;line-height:1.25;">${escapeHtml(copy.headline)}</h1>
    </div>
    <div style="padding:22px 24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:14px;line-height:1.6;">
      <p style="margin:0 0 12px;">Hi ${escapeHtml(firstName)},</p>
      <p style="margin:0 0 14px;color:#41191c;">${escapeHtml(copy.lead)}</p>
      ${awbBlock}
      <p style="margin:16px 0;">
        <a href="${escapeHtml(hidiTrackUrl)}" style="display:inline-block;background:#591d20;color:#fbf6f2;text-decoration:none;padding:11px 20px;border-radius:999px;font-size:13px;font-weight:600;">Track Your Order</a>
      </p>
      ${courierLinkHtml}
      ${itemsHtml ? `<h2 style="margin:20px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:0.08em;color:#6e4742;">Order Items · ${escapeHtml(orderNumber)}</h2><ul style="margin:0;padding-left:18px;">${itemsHtml}</ul>` : ""}
      <p style="margin:16px 0 4px;font-weight:600;color:#591d20;">${escapeHtml(paymentSummary)}</p>
      ${addressText ? `<p style="margin:4px 0 14px;font-size:13px;color:#6e4742;"><strong>Delivery address:</strong> ${escapeHtml(addressText)}</p>` : ""}
      <p style="margin:16px 0 0;font-size:13px;color:#6e4742;">${escapeHtml(copy.closingNote)}</p>
    </div>
  </div>
</body>
</html>`;

  const amountRupees = (order.totalPaise / 100).toFixed(2);
  const courierLabel = courier || "HIDI Dispatch";
  const awbLabel = awb || orderNumber;

  return {
    subject: copy.subjectPrefix,
    text,
    html,
    smsVariables: {
      customer_name: firstName.slice(0, 30),
      order_number: orderNumber.slice(0, 40),
      status: copy.shortStatus.slice(0, 40),
      courier: courierLabel.slice(0, 30),
      awb: awbLabel.slice(0, 40),
      tracking_url: hidiTrackUrl,
      amount: amountRupees,
    },
    whatsappVariables: [
      firstName.slice(0, 40),
      orderNumber.slice(0, 40),
      copy.shortStatus.slice(0, 60),
      awb ? `${courierLabel} · AWB ${awb}` : courierLabel,
      hidiTrackUrl,
    ],
  };
}
