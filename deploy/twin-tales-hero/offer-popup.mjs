export const OFFER_POPUP_CSS =
  '.hidi-offer-modal{position:fixed;inset:0;z-index:1300;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(36,10,12,.52);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:opacity .28s ease}' +
  '.hidi-offer-modal.is-open{opacity:1;pointer-events:auto}' +
  '.hidi-offer-modal__card{position:relative;width:min(440px,100%);max-height:calc(100dvh - 32px);overflow:hidden;border-radius:16px;background:linear-gradient(155deg,#642326 0%,#531a1d 55%,#431416 100%);color:#fff8ef;border:1px solid rgba(229,194,121,.42);box-shadow:0 24px 60px rgba(24,6,8,.42);padding:26px 24px 22px;transform:translateY(12px) scale(.98);transition:transform .28s ease;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);box-sizing:border-box}' +
  '.hidi-offer-modal.is-open .hidi-offer-modal__card{transform:translateY(0) scale(1)}' +
  '.hidi-offer-modal__close{position:absolute;top:12px;right:12px;width:36px;height:36px;border-radius:50%;border:1px solid rgba(229,194,121,.4);background:rgba(48,12,14,.55);color:#fff8ef;font-size:20px;line-height:1;display:grid;place-items:center;cursor:pointer;padding:0}' +
  '.hidi-offer-modal__close:hover{background:#73282c;border-color:#f1c36e}' +
  '.hidi-offer-modal__eyebrow{margin:0 0 6px;font-size:10.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#f1c36e}' +
  '.hidi-offer-modal__title{margin:0 0 14px;padding-right:34px;font-family:Georgia,"Times New Roman",serif;font-size:clamp(22px,4.5vw,28px);font-weight:400;line-height:1.18;color:#fff8ef}' +
  '.hidi-offer-modal__title em{font-style:italic;color:#f6d992}' +
  '.hidi-offer-modal__list{display:grid;gap:10px;margin:0 0 16px;padding:0;list-style:none}' +
  '.hidi-offer-modal__item{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-radius:10px;background:rgba(255,248,239,.08);border:1px solid rgba(229,194,121,.22)}' +
  '.hidi-offer-modal__gem{color:#f1c36e;font-size:12px;line-height:1.4;flex:0 0 auto}' +
  '.hidi-offer-modal__item strong{display:block;font-size:13.5px;font-weight:600;color:#fff8ef;line-height:1.3}' +
  '.hidi-offer-modal__item span{display:block;margin-top:2px;font-size:12px;color:rgba(255,248,239,.82);line-height:1.35}' +
  '.hidi-offer-modal__foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}' +
  '.hidi-offer-modal__cta{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:42px;padding:10px 20px;border-radius:999px;background:#e5c279;color:#3d1517 !important;font-size:12.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;text-decoration:none;border:0;cursor:pointer}' +
  '.hidi-offer-modal__cta:hover{background:#f1d394}' +
  '.hidi-offer-modal__timer{font-size:11.5px;color:rgba(255,248,239,.72)}' +
  '.hidi-offer-modal__progress{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(229,194,121,.22);overflow:hidden}' +
  '.hidi-offer-modal__bar{height:100%;width:100%;background:#f1c36e;transform-origin:left center;animation:hidiOfferBar 5s linear forwards}' +
  '@keyframes hidiOfferBar{from{transform:scaleX(1)}to{transform:scaleX(0)}}' +
  '@media (max-width:480px){.hidi-offer-modal__card{padding:22px 18px 20px;border-radius:14px}}' +
  '@media (prefers-reduced-motion:reduce){.hidi-offer-modal,.hidi-offer-modal__card{transition:none}.hidi-offer-modal__bar{animation:none}}';

export const OFFER_POPUP_SCRIPT =
  '<script data-hidi-offer-popup-script="true">(()=>{' +
  'if(window.__hidiOfferPopupInit)return;window.__hidiOfferPopupInit=true;' +
  'const DURATION_MS=5000,KEY="hidi_offer_popup_seen_v1";' +
  'const p=location.pathname||"/";' +
  'if(p.startsWith("/admin")||p.startsWith("/checkout"))return;' +
  'let isReload=false;try{const nav=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];isReload=nav&&nav.type==="reload";}catch{}' +
  'let seen=false;try{seen=sessionStorage.getItem(KEY)==="1";}catch{}' +
  'if(seen&&!(p==="/"&&isReload))return;' +
  'try{sessionStorage.setItem(KEY,"1");}catch{}' +
  'function openPopup(){' +
  'if(document.querySelector("[data-hidi-offer-popup]"))return;' +
  'const wrap=document.createElement("div");' +
  'wrap.className="hidi-offer-modal";' +
  'wrap.dataset.hidiOfferPopup="true";' +
  'wrap.setAttribute("role","dialog");' +
  'wrap.setAttribute("aria-modal","false");' +
  'wrap.setAttribute("aria-labelledby","hidi-offer-popup-title");' +
  'wrap.innerHTML=' +
  '\'<div class="hidi-offer-modal__card">\'+' +
  '\'<button type="button" class="hidi-offer-modal__close" aria-label="Close offers popup">&times;</button>\'+' +
  '\'<p class="hidi-offer-modal__eyebrow">HIDI EXCLUSIVE OFFERS</p>\'+' +
  '\'<h2 id="hidi-offer-popup-title" class="hidi-offer-modal__title">Special <em>Privileges</em> Waiting for You</h2>\'+' +
  '\'<ul class="hidi-offer-modal__list">\'+' +
  '\'<li class="hidi-offer-modal__item"><span class="hidi-offer-modal__gem" aria-hidden="true">&#10022;</span><div><strong>Flat &#8377;250 OFF Your First Order</strong><span>Shop &#8377;1,499+ &middot; Use Code: <strong>WELCOME250</strong></span></div></li>\'+' +
  '\'<li class="hidi-offer-modal__item"><span class="hidi-offer-modal__gem" aria-hidden="true">&#10022;</span><div><strong>Free Silver Coin Rewards</strong><span>2g on &#8377;5,000+ &middot; 5g on &#8377;10,000+ &middot; 10g on &#8377;15,000+</span></div></li>\'+' +
  '\'<li class="hidi-offer-modal__item"><span class="hidi-offer-modal__gem" aria-hidden="true">&#10022;</span><div><strong>Earn Rewards &amp; Free Shipping</strong><span>2 Points per &#8377;100 (1 Point = &#8377;1) &middot; Free delivery above &#8377;3,000</span></div></li>\'+' +
  '\'</ul>\'+' +
  '\'<div class="hidi-offer-modal__foot">\'+' +
  '\'<a href="/collections/all" class="hidi-offer-modal__cta">Shop Now &rarr;</a>\'+' +
  '\'<span class="hidi-offer-modal__timer" aria-live="polite">Closing in <strong data-sec>5</strong>s</span>\'+' +
  '\'</div>\'+' +
  '\'<div class="hidi-offer-modal__progress" aria-hidden="true"><div class="hidi-offer-modal__bar"></div></div>\'+' +
  '\'</div>\';' +
  'document.body.appendChild(wrap);' +
  'requestAnimationFrame(()=>wrap.classList.add("is-open"));' +
  'let closed=false,sec=5;' +
  'const secEl=wrap.querySelector("[data-sec]");' +
  'const tick=setInterval(()=>{sec=Math.max(0,sec-1);if(secEl)secEl.textContent=String(sec);if(sec<=0)clearInterval(tick);},1000);' +
  'const autoTimer=setTimeout(closePopup,DURATION_MS);' +
  'function onKey(e){if(e.key==="Escape")closePopup();}' +
  'function closePopup(){if(closed)return;closed=true;clearInterval(tick);clearTimeout(autoTimer);document.removeEventListener("keydown",onKey);wrap.classList.remove("is-open");setTimeout(()=>wrap.remove(),260);}' +
  'document.addEventListener("keydown",onKey);' +
  'wrap.querySelector(".hidi-offer-modal__close")?.addEventListener("click",closePopup);' +
  'wrap.querySelector(".hidi-offer-modal__cta")?.addEventListener("click",closePopup);' +
  'wrap.addEventListener("click",e=>{if(e.target===wrap)closePopup();});' +
  '}' +
  'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(openPopup,250),{once:true});' +
  'else setTimeout(openPopup,250);' +
  '})();</script>';
