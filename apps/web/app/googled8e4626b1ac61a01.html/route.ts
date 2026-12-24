export function GET() {
  return new Response("google-site-verification: googled8e4626b1ac61a01.html", {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
