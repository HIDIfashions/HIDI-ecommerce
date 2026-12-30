const STAMP_SVG =
  '<svg class="hidi-offer-modal__stamp" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">' +
  '<circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 2"/>' +
  '<circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
  '<line x1="12" y1="24" x2="52" y2="24" stroke="currentColor" stroke-width="1" opacity=".6"/>' +
  '<line x1="12" y1="40" x2="52" y2="40" stroke="currentColor" stroke-width="1" opacity=".6"/>' +
  '<text x="32" y="35" text-anchor="middle" font-size="10.5" font-weight="700" font-family="system-ui,sans-serif" fill="currentColor" transform="rotate(-14 32 32)">Active</text>' +
  '</svg>';

const GIFT_CROWN_SVG =
  '<div class="hidi-offer-modal__crown" aria-hidden="true">' +
  '<svg viewBox="0 0 72 44" width="66" height="40" fill="none">' +
  '<path d="M12 18L15 11L18 18L25 21L18 24L15 31L12 24L5 21L12 18Z" fill="#e5c279"/>' +
  '<circle cx="59" cy="14" r="2.2" fill="#e5c279"/>' +
  '<rect x="24" y="18" width="24" height="19" rx="3" fill="#7a272b" stroke="#f6d992" stroke-width="1.5"/>' +
  '<rect x="22" y="14" width="28" height="6" rx="2" fill="#591d20" stroke="#f6d992" stroke-width="1.5"/>' +
  '<rect x="33.5" y="14" width="5" height="23" fill="#e5c279"/>' +
  '<path d="M36 14C32 9 27 9 27 12.5C27 14 31 14 36 14ZM36 14C40 9 45 9 45 12.5C45 14 41 14 36 14Z" fill="#f6d992"/>' +
  '</svg>' +
  '</div>';

const WAVE_BG_SVG =
  '<svg class="hidi-offer-modal__waveSvg" viewBox="0 0 360 44" preserveAspectRatio="none" aria-hidden="true">' +
  '<path d="M0,10 Q180,38 360,10 L360,44 L0,44 Z" fill="url(#hidiOfferWaveGrad)"/>' +
  '<defs><linearGradient id="hidiOfferWaveGrad" x1="0" y1="0" x2="1" y2="0">' +
  '<stop offset="0%" stop-color="#591d20"/><stop offset="55%" stop-color="#762529"/><stop offset="100%" stop-color="#591d20"/>' +
  '</linearGradient></defs>' +
  '</svg>';

export const OFFER_POPUP_CSS =
  '.hidi-offer-modal{position:fixed;inset:0;z-index:1300;display:flex;align-items:center;justify-content:center;padding:24px 16px 16px;background:rgba(28,8,10,.62);opacity:0;pointer-events:none;transition:opacity .24s ease}' +
  '.hidi-offer-modal.is-open{opacity:1;pointer-events:auto}' +
  '.hidi-offer-modal__card{position:relative;width:min(380px,100%);max-height:calc(100dvh - 48px);border-radius:18px;background:linear-gradient(180deg,#fceee8 0%,#ffffff 24%,#ffffff 100%);color:#3b1315;box-shadow:0 24px 60px rgba(24,6,8,.42);transform:translateY(12px) scale(.98);transition:transform .28s ease;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);box-sizing:border-box;display:flex;flex-direction:column;overflow:visible}' +
  '.hidi-offer-modal.is-open .hidi-offer-modal__card{transform:translateY(0) scale(1)}' +
  '.hidi-offer-modal__crown{position:absolute;top:-24px;left:50%;transform:translateX(-50%);pointer-events:none;z-index:2;filter:drop-shadow(0 4px 10px rgba(45,10,12,.22))}' +
  '.hidi-offer-modal__close{position:absolute;top:10px;right:10px;z-index:3;width:30px;height:30px;border-radius:50%;border:1px solid rgba(89,29,32,.18);background:rgba(255,255,255,.86);color:#591d20;font-size:18px;line-height:1;display:grid;place-items:center;cursor:pointer;padding:0}' +
  '.hidi-offer-modal__close:hover{background:#591d20;color:#fbf6f2}' +
  '.hidi-offer-modal__top{padding:24px 18px 10px;text-align:center}' +
  '.hidi-offer-modal__eyebrow{margin:0 0 7px;font-size:10.5px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;color:#6c2024}' +
  '.hidi-offer-modal__clock{display:inline-flex;align-items:flex-start;justify-content:center;gap:6px}' +
  '.hidi-offer-modal__unit{display:flex;flex-direction:column;align-items:center;gap:3px}' +
  '.hidi-offer-modal__tile{min-width:34px;height:34px;padding:0 6px;border-radius:7px;background:linear-gradient(180deg,#762529 0%,#591d20 100%);color:#fbf6f2;font-size:19px;font-weight:700;line-height:34px;font-variant-numeric:tabular-nums;box-shadow:0 3px 8px rgba(89,29,32,.22)}' +
  '.hidi-offer-modal__unitLabel{font-size:8.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#7d4d50;line-height:1}' +
  '.hidi-offer-modal__colon{font-size:18px;font-weight:700;color:#591d20;line-height:34px}' +
  '.hidi-offer-modal__list{position:relative;display:grid;gap:10px;margin:0;padding:8px 14px 88px;list-style:none;overflow-y:auto;max-height:min(380px,54dvh);scrollbar-width:thin}' +
  '.hidi-offer-modal__coupon{position:relative;padding:15px 16px;border-radius:12px;background:#fdf4f0;border:1px solid rgba(89,29,32,.1);color:#591d20}' +
  '.hidi-offer-modal__cHead{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}' +
  '.hidi-offer-modal__big{display:flex;align-items:baseline;flex-wrap:wrap;gap:5px;font-size:clamp(20px,4.7vw,25px);font-weight:800;line-height:1.05;color:#6c2024;letter-spacing:-.02em}' +
  '.hidi-offer-modal__big small{font-size:.58em;font-weight:700}' +
  '.hidi-offer-modal__sub{margin:4px 0 0;font-size:13.5px;font-weight:600;color:#591d20;line-height:1.3}' +
  '.hidi-offer-modal__meta{display:flex;flex-direction:column;align-items:flex-end;text-align:right;flex:0 0 auto}' +
  '.hidi-offer-modal__stamp{width:52px;height:52px;color:rgba(108,32,36,.32);margin:-8px -4px -10px 0}' +
  '.hidi-offer-modal__badge{font-size:11px;font-weight:600;color:#6c3437;line-height:1.2}' +
  '.hidi-offer-modal__bullets{margin:10px 0 0;padding:0;list-style:none;display:grid;gap:3px;font-size:11.5px;color:#7d4d50;line-height:1.35}' +
  '.hidi-offer-modal__bullets li::before{content:"\\2022\\00a0";color:#8f585b}' +
  '.hidi-offer-modal__foot{position:absolute;left:0;right:0;bottom:0;z-index:3;border-radius:0 0 18px 18px;overflow:hidden;pointer-events:none}' +
  '.hidi-offer-modal__waveSvg{display:block;width:100%;height:26px}' +
  '.hidi-offer-modal__footBar{background:linear-gradient(90deg,#591d20 0%,#762529 55%,#591d20 100%);padding:4px 20px 18px;display:flex;justify-content:center;pointer-events:auto}' +
  '.hidi-offer-modal__ok{width:min(268px,100%);height:46px;border-radius:999px;border:1.5px solid rgba(255,255,255,.78);background:linear-gradient(180deg,#8c2e33 0%,#591d20 100%);box-shadow:0 6px 16px rgba(34,7,9,.36),inset 0 2px 3px rgba(255,255,255,.32);color:#ffffff;font-size:17px;font-weight:700;letter-spacing:.04em;cursor:pointer}' +
  '.hidi-offer-modal__ok:hover{filter:brightness(1.07)}' +
  '@media (max-width:480px){.hidi-offer-modal__card{width:min(350px,100%)}.hidi-offer-modal__coupon{padding:13px 14px}}' +
  '@media (prefers-reduced-motion:reduce){.hidi-offer-modal,.hidi-offer-modal__card{transition:none}}';

export const OFFER_POPUP_SCRIPT =
  '<script data-hidi-offer-popup-script="true">(()=>{' +
  'if(window.__hidiOfferPopupInit)return;window.__hidiOfferPopupInit=true;' +
  'const DURATION_MS=20000,KEY="hidi_offer_popup_seen_v1";' +
  'const p=location.pathname||"/";' +
  'if(p.startsWith("/admin")||p.startsWith("/checkout"))return;' +
  'let isReload=false;try{const nav=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];isReload=nav&&nav.type==="reload";}catch{}' +
  'let seen=false;try{seen=sessionStorage.getItem(KEY)==="1";}catch{}' +
  'if(seen&&!(p==="/"&&isReload))return;' +
  'try{sessionStorage.setItem(KEY,"1");}catch{}' +
  'function parts(){' +
  'const now=Date.now(),istOffset=19800000;' +
  'const istNow=new Date(now+istOffset);' +
  'const end=Date.UTC(istNow.getUTCFullYear(),istNow.getUTCMonth(),istNow.getUTCDate()+1,0,0,0)-istOffset;' +
  'const rem=Math.max(100,end-now);' +
  'const h=Math.floor(rem/3600000);' +
  'const m=Math.floor((rem%3600000)/60000);' +
  'const s=Math.floor((rem%60000)/1000);' +
  'const t=Math.floor((rem%1000)/100);' +
  'const pad=n=>String(n).padStart(2,"0");' +
  'return [pad(h),pad(m),pad(s),String(t)];' +
  '}' +
  'function openPopup(){' +
  'if(document.querySelector("[data-hidi-offer-popup]"))return;' +
  'const wrap=document.createElement("div");' +
  'wrap.className="hidi-offer-modal";' +
  'wrap.dataset.hidiOfferPopup="true";' +
  'wrap.setAttribute("role","dialog");' +
  'wrap.setAttribute("aria-modal","false");' +
  'wrap.setAttribute("aria-labelledby","hidi-offer-popup-title");' +
  'const t0=parts();' +
  'wrap.innerHTML=' +
  '\'<div class="hidi-offer-modal__card">\'+' +
  JSON.stringify(GIFT_CROWN_SVG) + '+' +
  '\'<button type="button" class="hidi-offer-modal__close" aria-label="Close offers popup">&times;</button>\'+' +
  '\'<div class="hidi-offer-modal__top" id="hidi-offer-popup-title">\'+' +
  '\'<p class="hidi-offer-modal__eyebrow">LIMITED-TIME OFFERS &middot; ENDS IN</p>\'+' +
  '\'<div class="hidi-offer-modal__clock" aria-live="off">\'+' +
  '\'<div class="hidi-offer-modal__unit"><span class="hidi-offer-modal__tile" data-t="0">\'+t0[0]+\'</span><span class="hidi-offer-modal__unitLabel">HRS</span></div><span class="hidi-offer-modal__colon">:</span>\'+' +
  '\'<div class="hidi-offer-modal__unit"><span class="hidi-offer-modal__tile" data-t="1">\'+t0[1]+\'</span><span class="hidi-offer-modal__unitLabel">MIN</span></div><span class="hidi-offer-modal__colon">:</span>\'+' +
  '\'<div class="hidi-offer-modal__unit"><span class="hidi-offer-modal__tile" data-t="2">\'+t0[2]+\'</span><span class="hidi-offer-modal__unitLabel">SEC</span></div><span class="hidi-offer-modal__colon">:</span>\'+' +
  '\'<div class="hidi-offer-modal__unit"><span class="hidi-offer-modal__tile" data-t="3">\'+t0[3]+\'</span><span class="hidi-offer-modal__unitLabel">MS</span></div>\'+' +
  '\'</div></div>\'+' +
  '\'<ul class="hidi-offer-modal__list">\'+' +
  '\'<li class="hidi-offer-modal__coupon"><div class="hidi-offer-modal__cHead"><div><div class="hidi-offer-modal__big">15% <small>off</small></div><p class="hidi-offer-modal__sub">All Storefront Styles</p></div><div class="hidi-offer-modal__meta">\'+' + JSON.stringify(STAMP_SVG) + '+\'<span class="hidi-offer-modal__badge">Sitewide</span></div></div><ul class="hidi-offer-modal__bullets"><li>15% off MRP applied automatically</li><li>Kurta Sets, Co-ords &amp; Anarkalis</li></ul></li>\'+' +
  '\'<li class="hidi-offer-modal__coupon"><div class="hidi-offer-modal__cHead"><div><div class="hidi-offer-modal__big">&#8377;250 <small>off</small></div><p class="hidi-offer-modal__sub">Orders Over &#8377;1,499</p></div><div class="hidi-offer-modal__meta">\'+' + JSON.stringify(STAMP_SVG) + '+\'<span class="hidi-offer-modal__badge">First order</span></div></div><ul class="hidi-offer-modal__bullets"><li>Use code WELCOME250 at checkout</li><li>Prepaid &amp; COD eligible</li></ul></li>\'+' +
  '\'<li class="hidi-offer-modal__coupon"><div class="hidi-offer-modal__cHead"><div><div class="hidi-offer-modal__big">2g &middot; 5g &middot; 10g <small>Silver</small></div><p class="hidi-offer-modal__sub">Orders Over &#8377;5,000</p></div><div class="hidi-offer-modal__meta">\'+' + JSON.stringify(STAMP_SVG) + '+\'<span class="hidi-offer-modal__badge">Auto-included</span></div></div><ul class="hidi-offer-modal__bullets"><li>2g on &#8377;5k+ &middot; 5g on &#8377;10k+ &middot; 10g on &#8377;15k+</li><li>999 Pure Silver Coin gift</li></ul></li>\'+' +
  '\'<li class="hidi-offer-modal__coupon"><div class="hidi-offer-modal__cHead"><div><div class="hidi-offer-modal__big">Free Ship <small>+ Points</small></div><p class="hidi-offer-modal__sub">Orders Over &#8377;3,000</p></div><div class="hidi-offer-modal__meta">\'+' + JSON.stringify(STAMP_SVG) + '+\'<span class="hidi-offer-modal__badge">Storewide</span></div></div><ul class="hidi-offer-modal__bullets"><li>Earn 2 Points per &#8377;100 (1 Point = &#8377;1)</li><li>Complimentary shipping above &#8377;3,000</li></ul></li>\'+' +
  '\'</ul>\'+' +
  '\'<div class="hidi-offer-modal__foot">\'+' +
  JSON.stringify(WAVE_BG_SVG) + '+' +
  '\'<div class="hidi-offer-modal__footBar"><button type="button" class="hidi-offer-modal__ok">OK</button></div>\'+' +
  '\'</div>\'+' +
  '\'</div>\';' +
  'document.body.appendChild(wrap);' +
  'requestAnimationFrame(()=>wrap.classList.add("is-open"));' +
  'let closed=false;' +
  'const tiles=[0,1,2,3].map(i=>wrap.querySelector(\'[data-t="\'+i+\'"]\'));' +
  'const tick=setInterval(()=>{const p=parts();tiles.forEach((el,i)=>{if(el&&el.textContent!==p[i])el.textContent=p[i];});},100);' +
  'let autoTimer=setTimeout(closePopup,DURATION_MS);' +
  'const pauseAuto=()=>{if(autoTimer){clearTimeout(autoTimer);autoTimer=0;}};' +
  'const card=wrap.querySelector(".hidi-offer-modal__card");' +
  'card?.addEventListener("pointerdown",pauseAuto,{passive:true});' +
  'card?.addEventListener("touchstart",pauseAuto,{passive:true});' +
  'card?.addEventListener("wheel",pauseAuto,{passive:true});' +
  'function onKey(e){if(e.key==="Escape")closePopup();}' +
  'function closePopup(){if(closed)return;closed=true;clearInterval(tick);pauseAuto();document.removeEventListener("keydown",onKey);wrap.classList.remove("is-open");setTimeout(()=>wrap.remove(),260);}' +
  'document.addEventListener("keydown",onKey);' +
  'wrap.querySelector(".hidi-offer-modal__close")?.addEventListener("click",closePopup);' +
  'wrap.querySelector(".hidi-offer-modal__ok")?.addEventListener("click",closePopup);' +
  'wrap.addEventListener("click",e=>{if(e.target===wrap)closePopup();});' +
  '}' +
  'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(openPopup,250),{once:true});' +
  'else setTimeout(openPopup,250);' +
  '})();</script>';
