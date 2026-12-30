export const CUSTOMER_REVIEWS_CSS =
  '.hidi-home-reviews{padding:clamp(34px,4.2vw,64px) clamp(14px,2.8vw,48px);background:#fbf6f2;color:#591d20;border-top:1px solid #eadfce;border-bottom:1px solid #eadfce;box-sizing:border-box}' +
  '.hidi-home-reviews__wrap{max-width:1760px;width:100%;margin:0 auto}' +
  '.hidi-home-reviews__head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:14px;margin:0 0 clamp(22px,2.8vw,34px)}' +
  '.hidi-home-reviews__eyebrow{margin:0 0 6px;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:clamp(10px,.78vw,12px);font-weight:700;letter-spacing:.18em;color:#7c5324;text-transform:uppercase}' +
  '.hidi-home-reviews__title{margin:0;font-family:Georgia,"Times New Roman",serif;font-size:clamp(24px,2.8vw,42px);font-weight:400;line-height:1.15;color:#591d20}' +
  '.hidi-home-reviews__title em{font-style:italic;color:#7a3134}' +
  '.hidi-home-reviews__summary{display:inline-flex;align-items:center;gap:10px;padding:9px 16px;border-radius:999px;background:#fffaf2;border:1px solid #dfc9ae;color:#591d20;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:12.5px;font-weight:600;box-shadow:0 4px 14px rgba(89,29,32,.06)}' +
  '.hidi-home-reviews__actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px}' +
  '.hidi-home-reviews__uploadCta{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:999px;background:#591d20;color:#fff8ef !important;border:1px solid #591d20;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:12.5px;font-weight:600;text-decoration:none;white-space:nowrap;transition:background .16s ease}' +
  '.hidi-home-reviews__uploadCta:hover{background:#69282a}' +
  '.hidi-home-reviews__stars{color:#c99b52;letter-spacing:1.5px;font-size:14px;line-height:1}' +
  '.hidi-home-reviews__grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(12px,1.5vw,24px);align-items:stretch}' +
  '.hidi-review-card{display:flex;flex-direction:column;justify-content:space-between;gap:14px;padding:clamp(16px,1.5vw,24px);border-radius:14px;background:#fffdf9;border:1px solid #e3d5c3;box-shadow:0 4px 12px rgba(89,29,32,.05);min-width:0}' +
  '.hidi-review-card__top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}' +
  '.hidi-review-card__badge{padding:3px 9px;border-radius:999px;background:#f4eadc;border:1px solid rgba(201,155,82,.38);color:#591d20;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap}' +
  '.hidi-review-card__heading{margin:10px 0 6px;font-family:Georgia,"Times New Roman",serif;font-size:clamp(16px,1.25vw,19px);font-weight:400;line-height:1.3;color:#591d20}' +
  '.hidi-review-card__body{margin:0;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:13.5px;line-height:1.62;color:#4a3731;overflow-wrap:anywhere}' +
  '.hidi-review-card__media{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}' +
  '.hidi-review-card__mediaItem{width:68px;height:82px;border-radius:8px;overflow:hidden;border:1px solid #e3d5c3;background:#faf4ea;flex:0 0 auto}' +
  '.hidi-review-card__mediaItem img,.hidi-review-card__mediaItem video{width:100%;height:100%;object-fit:cover;display:block}' +
  '.hidi-review-card__product{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:10px;background:#faf4ea;border:1px solid #eadfce;text-decoration:none;color:#591d20;transition:border-color .16s ease,background .16s ease}' +
  '.hidi-review-card__product:hover{border-color:#c99b52;background:#f5ecdc}' +
  '.hidi-review-card__thumb{width:38px;height:48px;border-radius:6px;object-fit:cover;flex:0 0 38px;background:#efe7da}' +
  '.hidi-review-card__prodcopy{min-width:0;display:grid;gap:2px}' +
  '.hidi-review-card__prodname{font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:12px;font-weight:600;color:#591d20;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.hidi-review-card__prodcta{font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:11px;color:#8a5e2b}' +
  '.hidi-review-card__meta{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid #efe5d8;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:11.5px;color:#745c54}' +
  '.hidi-review-card__author{font-weight:600;color:#591d20}' +
  '.hidi-home-reviews__empty{margin:0;padding:22px;border-radius:12px;background:#fffdf9;border:1px dashed #d9c9b4;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:13.5px;color:#5d4640}' +
  '@media (max-width:1100px){.hidi-home-reviews__grid{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
  '@media (max-width:640px){.hidi-home-reviews{padding:28px 0 32px}.hidi-home-reviews__head,.hidi-home-reviews__empty{padding-inline:14px;margin-inline:0}.hidi-home-reviews__grid{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:min(82vw,310px);gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 14px 8px;-webkit-overflow-scrolling:touch;scrollbar-width:none}.hidi-home-reviews__grid::-webkit-scrollbar{display:none}.hidi-review-card{scroll-snap-align:center}}' +
  '@media (max-width:300px){.hidi-home-reviews__head{padding-inline:12px}.hidi-home-reviews__grid{grid-auto-columns:calc(100vw - 24px);padding-inline:12px}.hidi-review-card{padding:14px}}';

export const CUSTOMER_REVIEWS_SCRIPT = `<script data-hidi-customer-reviews-script="true">(()=>{
if(window.__hidiCustomerReviewsInit)return;window.__hidiCustomerReviewsInit=true;
const CACHE_KEY="hidi_featured_reviews_v1";
const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=u=>typeof u==="string"&&(u.startsWith("/")&&!u.startsWith("//")||/^https:\\/\\//i.test(u))?u:"";
const thumbUrl=u=>{const s=safeUrl(u);if(!s)return "";try{const parsed=new URL(s,location.origin);if(parsed.pathname.startsWith("/media/products/")){const clean=parsed.pathname.replace(/^\\/media\\/products\\/(?:_display_v2\\/)?/,"/media/products/_display_v2/");return "/_next/image?"+new URLSearchParams({url:clean,w:"96",q:"75"}).toString();}}catch{}return s;};
const fmtDate=v=>{try{return new Intl.DateTimeFormat("en-IN",{dateStyle:"medium"}).format(new Date(v));}catch{return "";}};
let current=null,section=null,placing=false,placeQueued=false,revObs=null;
try{const raw=localStorage.getItem(CACHE_KEY);if(raw){const d=JSON.parse(raw);if(d&&Array.isArray(d.reviews))current=d;}}catch{}
function renderBody(host,data){
  if(!data || !Array.isArray(data.reviews) || !data.reviews.length){
    host.hidden=true;
    return;
  }
  host.hidden=false;
  const sig=JSON.stringify(data);
  if(host.dataset.sig===sig)return;
  host.dataset.sig=sig;
  const avg=Number(data.averageRating||0).toFixed(1);
  const cnt=Number(data.reviewCount||data.reviews.length);
  const cards=data.reviews.slice(0,8).map(r=>{
    const rating=Math.max(1,Math.min(5,Math.round(Number(r.rating)||5)));
    const stars="\u2605".repeat(rating)+"\u2606".repeat(5-rating);
    const title=r.title?('<h3 class="hidi-review-card__heading">'+esc(r.title)+'</h3>'):"";
    const mediaList=Array.isArray(r.media)?r.media.slice(0,4).map(m=>{const u=safeUrl(m&&m.url);if(!u)return "";const isVid=(m&&m.type==="video")||/\\.(?:mp4|webm|mov)(?:[?#]|$)/i.test(u);return '<div class="hidi-review-card__mediaItem">'+(isVid?'<video src="'+esc(u)+'" controls muted playsinline preload="metadata" controlsList="nodownload noplaybackrate" disablePictureInPicture oncontextmenu="return false"></video>':'<img src="'+esc(u)+'" alt="Customer review photo" loading="lazy" decoding="async" draggable="false">')+'</div>';}).filter(Boolean).join(""):"";
    const mediaHtml=mediaList?('<div class="hidi-review-card__media">'+mediaList+'</div>'):"";
    const prod=r.product&&r.product.slug?('<a class="hidi-review-card__product" href="/products/'+encodeURIComponent(r.product.slug)+'">'+(safeUrl(r.product.imageUrl)?'<img class="hidi-review-card__thumb" src="'+esc(thumbUrl(r.product.imageUrl))+'" alt="'+esc(r.product.imageAlt||r.product.name)+'" width="38" height="48" loading="lazy" decoding="async" draggable="false">':"")+'<span class="hidi-review-card__prodcopy"><span class="hidi-review-card__prodname">'+esc(r.product.name)+'</span><span class="hidi-review-card__prodcta">View piece \u2192</span></span></a>'):"";
    return '<article class="hidi-review-card"><div><div class="hidi-review-card__top"><span class="hidi-home-reviews__stars" role="img" aria-label="'+rating+' out of 5 stars">'+stars+'</span>'+(r.verifiedPurchase?'<span class="hidi-review-card__badge">Verified purchase</span>':"")+'</div>'+title+'<p class="hidi-review-card__body">'+esc(r.body)+'</p>'+mediaHtml+'</div><div>'+prod+'<div class="hidi-review-card__meta"><span class="hidi-review-card__author">'+esc(r.reviewerName||"HIDI Customer")+'</span><span>'+esc(fmtDate(r.createdAt))+'</span></div></div></article>';
  }).join("");
  host.innerHTML='<div class="hidi-home-reviews__wrap"><header class="hidi-home-reviews__head"><div><p class="hidi-home-reviews__eyebrow">CUSTOMER REVIEWS</p><h2 id="hidi-home-reviews-title" class="hidi-home-reviews__title">Worn &amp; loved by <em>our customers.</em></h2></div><div class="hidi-home-reviews__actions"><div class="hidi-home-reviews__summary"><span class="hidi-home-reviews__stars" aria-hidden="true">\u2605\u2605\u2605\u2605\u2605</span><span>'+esc(avg)+' / 5 · '+cnt+' verified review'+(cnt===1?"":"s")+'</span></div><a class="hidi-home-reviews__uploadCta" href="/account/orders">Upload photo / video review \u2192</a></div></header><div class="hidi-home-reviews__grid">'+cards+'</div></div>';
}
function place(){
  if(placing || location.pathname!=="/")return;
  const anchor=document.querySelector('#meet-hidi');
  const footer=document.querySelector('footer.footer,footer');
  if(!anchor && !footer)return;
  placing=true;
  try{
    if(!section || !section.isConnected){
      section=document.querySelector('[data-hidi-customer-reviews="true"]');
      if(!section){
        section=document.createElement("section");
        section.className="hidi-home-reviews";
        section.setAttribute("data-hidi-customer-reviews","true");
        section.setAttribute("aria-labelledby","hidi-home-reviews-title");
        section.hidden=true;
      }
    }
    renderBody(section,current);
    if(anchor && anchor.parentElement){
      if(section.previousElementSibling!==anchor)anchor.after(section);
    }else if(footer && footer.parentElement){
      if(section.nextElementSibling!==footer)footer.before(section);
    }
  }finally{placing=false;}
}
function schedulePlace(){
  if(placeQueued || placing)return;
  placeQueued=true;
  requestAnimationFrame(()=>{placeQueued=false;place();});
}
function boot(){
  place();loadReviews();
  revObs=new MutationObserver(()=>{if(!placing && (!section || !section.isConnected))place();});
  revObs.observe(document.body,{childList:true,subtree:true});
  setTimeout(()=>{if(revObs && section && section.isConnected)revObs.disconnect();},8000);
}
async function loadReviews(){
  if(location.pathname!=="/")return;
  try{
    window.__hidiFeaturedReviewsPromise=window.__hidiFeaturedReviewsPromise||fetch("/api/store/reviews/featured?limit=8").then(r=>r.ok?r.json():null);
    const d=await window.__hidiFeaturedReviewsPromise;
    if(d && Array.isArray(d.reviews)){
      current=d;
      try{localStorage.setItem(CACHE_KEY,JSON.stringify(d));}catch{}
      place();
    }
  }catch{}
}
if(location.pathname==="/")loadReviews();
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
window.addEventListener("pageshow",place);
})();</script>`;
