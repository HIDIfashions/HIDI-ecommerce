export const AD_VIDEOS_DEFAULTS = Object.freeze({
  version: 1,
  items: [
    {
      id: "ad-video-1",
      videoUrl: "/api/hidi/hero-asset/brand/hero/media/20261226/1798271615456-25a11a98-b261-4022-94e4-cd2af82aa9f5.mp4",
      posterUrl: "/brand/reel-posters/daily-dose.webp?v=20261226",
      eyebrow: "DAILY DOSE",
      title: "Everyday Kurta Sets",
      ctaLabel: "Shop Daily Dose",
      href: "/collections/casual-wear",
    },
    {
      id: "ad-video-5",
      videoUrl: "/api/hidi/hero-asset/brand/hero/media/20261226/1798270795199-503029e4-4b8b-4c48-81cd-0ee9077e5137.mp4",
      posterUrl: "/brand/reel-posters/twin-tales.webp?v=20261226",
      eyebrow: "TWIN TALES",
      title: "Co-ord & Kurta Stories",
      ctaLabel: "Shop Twin Tales",
      href: "/collections/twin-tales",
    },
    {
      id: "ad-video-4",
      videoUrl: "/api/hidi/hero-asset/brand/hero/media/20261226/1798271427791-bf3ee52d-991d-43bb-8ea6-25518365d229.mp4",
      posterUrl: "/brand/reel-posters/ananyas-closet.webp?v=20261226",
      eyebrow: "ANANYA\u2019S CLOSET",
      title: "Crafted to Move With You",
      ctaLabel: "Shop Ananya\u2019s Closet",
      href: "/collections/ananyas-pick",
    },
    {
      id: "ad-video-3",
      videoUrl: "/api/hidi/hero-asset/brand/hero/media/20261226/1798270951150-66a4f292-da9d-4ae4-8413-09f5a3ffa71a.mp4",
      posterUrl: "/brand/reel-posters/pretty-little-plans.webp?v=20261226",
      eyebrow: "PRETTY LITTLE PLANS",
      title: "Occasion Ready Sets",
      ctaLabel: "Shop Pretty Little Plans",
      href: "/collections/occasional-wear",
    },
    {
      id: "ad-video-2",
      videoUrl: "/api/hidi/hero-asset/brand/hero/media/20261226/1798271665146-9b68c819-271b-4204-b2d0-eaf42d6fbded.mp4",
      posterUrl: "/brand/reel-posters/chill-vibes.webp?v=20261226",
      eyebrow: "CHILL VIBES",
      title: "Effortless Workwear",
      ctaLabel: "Shop Chill Vibes",
      href: "/collections/work-wear",
    },
  ],
});

const DEFAULTS_JSON = JSON.stringify(AD_VIDEOS_DEFAULTS);

export const AD_VIDEOS_SERVER_CODE = `
const AD_VIDEOS_DEFAULTS = ${DEFAULTS_JSON};
const AD_VIDEOS_KEY = "brand/landing-media/ad-videos.json";
const AD_VIDEOS_PREVIOUS_KEY = "brand/landing-media/ad-videos-previous.json";
function cleanAdVideoText(value, fallback, limit) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.replace(/[\\u0000-\\u001f]/g, " ").trim();
  return trimmed && trimmed.length <= limit ? trimmed : fallback;
}
function isDisallowedAdHost(hostname) {
  const h = String(hostname || "").trim().toLowerCase();
  return !h || h === "localhost" || h === "0.0.0.0" || h === "::1" || h.endsWith(".local") || h.endsWith(".internal")
    || /^127\\./.test(h) || /^10\\./.test(h) || /^192\\.168\\./.test(h) || /^169\\.254\\./.test(h) || /^172\\.(1[6-9]|2\\d|3[01])\\./.test(h);
}
function safeAdVideoUrl(value, fallback) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500 || /[\\u0000-\\u0020"'<>]/.test(trimmed)) return fallback;
  if (/^https:\\/\\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password || isDisallowedAdHost(parsed.hostname)) return fallback;
      return parsed.toString();
    } catch {
      return fallback;
    }
  }
  const normalized = canonicalMediaUrl(trimmed);
  if (!normalized || normalized.length > 500 || normalized.startsWith("//") || !normalized.startsWith("/")) return fallback;
  return /[\\u0000-\\u0020"'<>]/.test(normalized) ? fallback : normalized;
}
async function resolveAdVideoImportUrl(rawUrl) {
  const trimmed = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!trimmed) throw new Error("Paste a Google Drive link or public https:// video/image URL.");
  if (trimmed.startsWith("/video/drive/") || trimmed.startsWith("/api/hidi/") || trimmed.startsWith("/brand/") || trimmed.startsWith("/media/")) {
    const safeLocal = safeAdVideoUrl(trimmed, "");
    if (!safeLocal) throw new Error("Enter a valid local media path.");
    return { url: safeLocal, label: "Media path" };
  }
  let parsed;
  try { parsed = new URL(trimmed); } catch { throw new Error("Enter a valid Google Drive link or https:// URL."); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || isDisallowedAdHost(parsed.hostname)) {
    throw new Error("Enter a valid public https:// URL or Google Drive link.");
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "drive.google.com") {
    const folderMatch = /\\/drive\\/(?:u\\/\\d+\\/)?folders\\/([A-Za-z0-9_-]{10,})/.exec(parsed.pathname);
    if (folderMatch) {
      const folderId = folderMatch[1];
      const pageRes = await fetch("https://drive.google.com/drive/folders/" + folderId, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(20000),
      });
      if (!pageRes.ok) throw new Error("Unable to read Google Drive folder (HTTP " + pageRes.status + "). Ensure sharing is 'Anyone with the link'.");
      const html = await pageRes.text();
      const dec = html
        .replace(/\\\\x([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
      const escFolder = folderId.replace(/[.*+?^\${}()|[\\]\\\\]/g, (ch) => "\\\\" + ch);
      const match = new RegExp('\\\\["([A-Za-z0-9_-]{25,45})"\\\\s*,\\\\s*\\\\["' + escFolder + '"\\\\]\\\\s*,\\\\s*"([^"]+)"\\\\s*,\\\\s*"((?:video|image)\\\\/[^"]+)"').exec(dec);
      if (!match) throw new Error("No shared video or image file was found in that Google Drive folder. Share as 'Anyone with the link' or paste the file link.");
      const safeName = match[2].replace(/[^A-Za-z0-9._-]+/g, "-").slice(0, 60) || "reel.mp4";
      return { url: "/video/drive/" + match[1] + "/" + safeName, label: "Drive: " + safeName };
    }
    const fileMatch = /\\/file\\/d\\/([A-Za-z0-9_-]{10,})/.exec(parsed.pathname);
    const idParam = parsed.searchParams.get("id");
    const fileId = fileMatch?.[1] || (idParam && /^[A-Za-z0-9_-]{10,}$/.test(idParam) ? idParam : "");
    if (fileId) {
      return { url: "/video/drive/" + fileId + "/reel.mp4", label: "Google Drive video" };
    }
  }
  const safeHttps = safeAdVideoUrl(parsed.toString(), "");
  if (!safeHttps) throw new Error("Enter a valid https:// video or image URL.");
  return { url: safeHttps, label: "Link media" };
}
function resolveAdPosterUrl(rawPoster, videoUrl, def) {
  if (videoUrl === def.videoUrl && def.posterUrl) return def.posterUrl;
  const clean = safeAdVideoUrl(rawPoster, "");
  if (clean && !clean.startsWith("/products/")) return clean;
  if (def.posterUrl && /\\/brand\\/hero\\/media\\/20261226\\//.test(String(videoUrl || ""))) return def.posterUrl;
  return "";
}
function publicAdVideos(raw) {
  const source = Array.isArray(raw?.items) ? raw.items : [];
  return {
    version: 1,
    items: AD_VIDEOS_DEFAULTS.items.map((def, idx) => {
      const entry =
        source.find(x => x && typeof x === "object" && (x.href === def.href || x.id === def.id)) ||
        (source[idx] && typeof source[idx] === "object" ? source[idx] : {});
      const videoUrl = safeAdVideoUrl(entry.videoUrl, def.videoUrl);
      return {
        id: def.id,
        videoUrl,
        posterUrl: resolveAdPosterUrl(entry.posterUrl, videoUrl, def),
        eyebrow: cleanAdVideoText(entry.eyebrow, def.eyebrow, 40),
        title: cleanAdVideoText(entry.title, def.title, 60),
        ctaLabel: cleanAdVideoText(entry.ctaLabel, def.ctaLabel, 40),
        href: safeAdVideoUrl(entry.href, def.href),
      };
    }),
  };
}
function requestedAdVideos(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !Array.isArray(raw.items) || raw.items.length !== 5) {
    throw new Error("Provide all 5 advertising video cards.");
  }
  return {
    version: 1,
    items: AD_VIDEOS_DEFAULTS.items.map((def, idx) => {
      const entry =
        raw.items.find(x => x && typeof x === "object" && (x.href === def.href || x.id === def.id)) ||
        raw.items[idx];
      if (!entry || typeof entry !== "object") throw new Error("Invalid ad video card " + (idx + 1));
      const videoUrl = safeAdVideoUrl(entry.videoUrl, "");
      if (!videoUrl) throw new Error("Choose a valid uploaded MP4/WebM video for card " + (idx + 1));
      const eyebrow = cleanAdVideoText(entry.eyebrow, "", 40);
      const title = cleanAdVideoText(entry.title, "", 60);
      const ctaLabel = cleanAdVideoText(entry.ctaLabel, "", 40);
      if (!title) throw new Error("Enter a title for ad video card " + (idx + 1));
      if (!ctaLabel) throw new Error("Enter a button label for ad video card " + (idx + 1));
      return {
        id: def.id,
        videoUrl,
        posterUrl: resolveAdPosterUrl(entry.posterUrl, videoUrl, def),
        eyebrow: eyebrow || def.eyebrow,
        title,
        ctaLabel,
        href: safeAdVideoUrl(entry.href, def.href),
      };
    }),
  };
}
async function saveAdVideos(next) {
  const before = publicAdVideos(await storageGetJson(AD_VIDEOS_KEY));
  await storagePutJson(AD_VIDEOS_PREVIOUS_KEY, before);
  await storagePutJson(AD_VIDEOS_KEY, { ...next, updatedAt: new Date().toISOString() });
}
`;

export const AD_VIDEOS_SERVER_HANDLERS = `
      if (pathname === "/api/hidi/landing-media-ad-videos") {
        if (request.method !== "GET") { response.setHeader("Allow", "GET"); sendJson(response, 405, { message: "Method not allowed" }); return true; }
        const [current, previous] = await Promise.all([storageGetJson(AD_VIDEOS_KEY), storageGetJson(AD_VIDEOS_PREVIOUS_KEY)]);
        sendJson(response, 200, { current: publicAdVideos(current), previous: previous ? publicAdVideos(previous) : null });
        return true;
      }
      if (pathname === "/api/hidi/landing-media-ad-videos-import") {
        if (request.method !== "POST") { response.setHeader("Allow", "POST"); sendJson(response, 405, { message: "Method not allowed" }); return true; }
        try {
          const body = await readJsonBody(request);
          const imported = await resolveAdVideoImportUrl(body?.sourceUrl);
          sendJson(response, 200, imported);
        } catch (error) {
          sendJson(response, 400, { message: error.message || "Enter a valid Google Drive link or media URL" });
        }
        return true;
      }
      if (["/api/hidi/landing-media-ad-videos-publish", "/api/hidi/landing-media-ad-videos-reset", "/api/hidi/landing-media-ad-videos-restore"].includes(pathname)) {
        if (request.method !== "POST") { response.setHeader("Allow", "POST"); sendJson(response, 405, { message: "Method not allowed" }); return true; }
        let next;
        if (pathname.endsWith("-publish")) {
          try { next = requestedAdVideos(await readJsonBody(request)); }
          catch (error) { sendJson(response, 400, { message: error.message || "Use valid ad video details" }); return true; }
        } else if (pathname.endsWith("-reset")) {
          next = publicAdVideos(null);
        } else {
          const previous = await storageGetJson(AD_VIDEOS_PREVIOUS_KEY);
          if (!previous) { sendJson(response, 404, { message: "There are no previous ad videos yet" }); return true; }
          next = publicAdVideos(previous);
        }
        await saveAdVideos(next);
        sendJson(response, 200, { current: publicAdVideos(next) });
        return true;
      }
`;

export const AD_VIDEOS_ADMIN_CSS = `
.ad-videos-card{margin-top:18px;border:1px solid var(--line);border-radius:16px;padding:18px;background:var(--paper)}
.ad-videos-card summary{cursor:pointer;font-size:17px;font-weight:700;color:var(--wine);list-style:none}
.ad-videos-card summary::-webkit-details-marker{display:none}
.ad-videos-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:14px;margin-top:14px}
.ad-video-slot{display:grid;gap:10px;padding:14px;border:1px solid var(--line);border-radius:12px;background:#fbf8f3;align-content:start}
.ad-video-preview{position:relative;aspect-ratio:9/15;border-radius:10px;overflow:hidden;background:#241817;border:1px solid #d7c7ba}
.ad-video-preview video,.ad-video-preview img{width:100%;height:100%;object-fit:cover;display:block}
.ad-video-slot input[type="text"],.ad-video-slot input[type="url"],.ad-video-slot select{width:100%;min-width:0;margin-top:4px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink);font-size:12.5px}
.ad-video-upload-row{display:grid;gap:6px}
.ad-video-import-row{display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center}
.ad-video-import-row input{margin-top:0 !important}
.ad-video-upload-progress{font-size:11px;color:var(--wine);min-height:16px}
`;

export const AD_VIDEOS_ADMIN_HTML = `
<details class="card ad-videos-card" id="adVideosEditor" open>
<summary>Homepage Advertising Videos (5 Category Reels)</summary>
<p class="hint">Upload videos or images (MP4, WebM, MOV, M4V, MKV, AVI, JPG, PNG, WebP, AVIF) or import Google Drive / https:// media links for each of the 5 “IN THE SPOTLIGHT” cards.</p>
<form id="adVideosForm"><fieldset id="adVideosFields" disabled style="border:0;margin:0;padding:0">
<div class="ad-videos-grid" id="adVideosGrid"></div>
<div class="actions"><button id="adVideosSave" class="btn" type="submit">Save &amp; Publish Ad Videos</button><button id="adVideosRestore" class="btn secondary" type="button">Restore Previous Ad Videos</button><button id="adVideosReset" class="btn secondary" type="button">Use Built-in Videos</button></div>
</fieldset></form>
<p class="hint" id="adVideosStatus" role="status" aria-live="polite">Loading current ad videos...</p>
</details>
`;

export const AD_VIDEOS_ADMIN_JS = `
const adVideosDefaults = ${DEFAULTS_JSON};
const adLinkOptions = [
  ["/collections/casual-wear", "Daily Dose (Casual Wear)"],
  ["/collections/twin-tales", "Twin Tales"],
  ["/collections/ananyas-pick", "Ananya’s Closet"],
  ["/collections/occasional-wear", "Pretty Little Plans (Occasional Wear)"],
  ["/collections/work-wear", "Chill Vibes (Work Wear)"],
  ["/collections/new-arrivals", "New Arrivals"],
  ["/collections/all", "Shop All"],
];
let adVideosCurrent = structuredClone(adVideosDefaults), adVideosPrevious = null, adVideosLoaded = false, adVideosDirty = false, adVideosBusy = false;
function adVideosSay(msg, err=false){$("adVideosStatus").textContent=msg;$("adVideosStatus").style.color=err?"#9b2424":"#602124";}
function adVideosButtons(){
  $("adVideosFields").disabled=!adVideosLoaded || adVideosBusy;
  $("adVideosSave").disabled=demoMode || !adVideosDirty || adVideosBusy;
  $("adVideosReset").disabled=demoMode || adVideosBusy;
  $("adVideosRestore").disabled=demoMode || !adVideosPrevious || adVideosBusy;
}
function adVideosFormValue(){
  return { items: adVideosDefaults.items.map((def, i)=>({
    id: def.id,
    videoUrl: $("adVidUrl-"+i).value,
    posterUrl: adVideosCurrent.items[i]?.posterUrl || def.posterUrl,
    eyebrow: $("adVidEyebrow-"+i).value,
    title: $("adVidTitle-"+i).value,
    ctaLabel: $("adVidCta-"+i).value,
    href: $("adVidHref-"+i).value,
  })) };
}
function adMediaIsImageUrl(url){
  return /\\.(?:jpe?g|png|webp|avif)(?:[?#]|$)/i.test(String(url||""));
}
function detectAdUploadMime(file){
  const raw=(file?.type||"").split(";")[0].trim().toLowerCase();
  const name=String(file?.name||"").toLowerCase();
  if(["image/jpeg","image/png","image/webp","image/avif"].includes(raw))return raw;
  if(/\\.jpe?g$/.test(name))return "image/jpeg";
  if(/\\.png$/.test(name))return "image/png";
  if(/\\.webp$/.test(name))return "image/webp";
  if(/\\.avif$/.test(name))return "image/avif";
  if(raw==="video/webm" || /\\.(?:webm|ogv)$/.test(name))return "video/webm";
  if(raw.startsWith("video/") || /\\.(?:mp4|mov|m4v|mkv|avi|3gp)$/.test(name))return "video/mp4";
  return "";
}
function renderAdPreviewMedia(box,url,title){
  box.replaceChildren();
  if(adMediaIsImageUrl(url)){
    const img=document.createElement("img");
    img.src=url; img.alt=title||"Spotlight media";
    box.append(img);
    return;
  }
  const vid=document.createElement("video");
  vid.src=url; vid.muted=true; vid.loop=true; vid.autoplay=true; vid.playsInline=true; vid.controls=true; vid.preload="metadata";
  box.append(vid);
}
function renderAdVideosForm(data){
  adVideosCurrent = data || structuredClone(adVideosDefaults);
  const host = $("adVideosGrid");
  host.replaceChildren();
  const libAssets = (typeof heroLibrary !== "undefined" && Array.isArray(heroLibrary)) ? heroLibrary.filter(a=>a && (a.type==="video" || a.type==="image")) : [];
  adVideosDefaults.items.forEach((def, i) => {
    const item = adVideosCurrent.items?.[i] || def;
    const card = document.createElement("div"); card.className = "ad-video-slot";
    const head = document.createElement("strong"); head.textContent = "Card " + (i + 1) + " · " + def.eyebrow;
    const previewBox = document.createElement("div"); previewBox.className = "ad-video-preview";
    renderAdPreviewMedia(previewBox, item.videoUrl, item.title || def.title);

    const uploadWrap = document.createElement("div"); uploadWrap.className = "ad-video-upload-row";
    const fileInput = document.createElement("input"); fileInput.type = "file"; fileInput.accept = "video/mp4,video/webm,video/quicktime,video/x-m4v,video/x-matroska,video/avi,video/ogg,video/3gpp,video/*,image/jpeg,image/png,image/webp,image/avif,.mp4,.webm,.mov,.m4v,.mkv,.avi,.ogv,.3gp,.jpg,.jpeg,.png,.webp,.avif"; fileInput.hidden = true;
    const uploadBtn = document.createElement("button"); uploadBtn.type = "button"; uploadBtn.className = "btn secondary"; uploadBtn.textContent = "Upload video or image";
    const prog = document.createElement("div"); prog.className = "ad-video-upload-progress";
    uploadBtn.onclick = () => fileInput.click();
    fileInput.onchange = async () => {
      const f = fileInput.files?.[0]; if (!f) return;
      const mime = detectAdUploadMime(f);
      if (!mime) { adVideosSay("Unsupported file format. Use MP4, WebM, MOV, M4V, MKV, AVI, 3GP, JPG, PNG, WebP or AVIF.", true); return; }
      adVideosBusy = true; adVideosButtons(); prog.textContent = "Uploading " + f.name + "...";
      try {
        const asset = demoMode ? { id: "demo-ad-"+Date.now(), type: mime.startsWith("image/") ? "image" : "video", url: URL.createObjectURL(f), originalName: f.name } : await new Promise((resolve,reject)=>{
          const xhr = new XMLHttpRequest(); xhr.open("POST","/api/hidi/hero-upload"); xhr.setRequestHeader("Content-Type", mime); xhr.setRequestHeader("X-HIDI-Filename", encodeURIComponent(f.name || "media"));
          xhr.upload.onprogress = ev => { if(ev.lengthComputable) prog.textContent = "Uploading " + Math.round(ev.loaded/ev.total*100) + "%"; };
          xhr.onload = () => { try { const d = JSON.parse(xhr.responseText || "{}"); if (xhr.status<200 || xhr.status>=300) throw new Error(d.message || "Upload failed"); resolve(d.asset); } catch(e){ reject(e); } };
          xhr.onerror = () => reject(new Error("Upload failed")); xhr.send(f);
        });
        if (!demoMode && typeof heroLibrary !== "undefined") heroLibrary = [asset, ...heroLibrary];
        $("adVidUrl-"+i).value = asset.url;
        if (![...$("adVidPick-"+i).options].some(o=>o.value===asset.url)) $("adVidPick-"+i).add(new Option("Uploaded: " + (asset.originalName || asset.url), asset.url));
        $("adVidPick-"+i).value = asset.url;
        renderAdPreviewMedia(previewBox, asset.url, item.title || def.title);
        adVideosDirty = true; prog.textContent = "Uploaded! Click Save & Publish Ad Videos."; adVideosSay("Media uploaded to card " + (i+1) + ". Click Save & Publish Ad Videos to make it live.");
      } catch (err) { prog.textContent = ""; adVideosSay(err.message || "Upload failed", true); }
      finally { fileInput.value = ""; adVideosBusy = false; adVideosButtons(); }
    };
    const importRow = document.createElement("div"); importRow.className = "ad-video-import-row";
    const linkInput = document.createElement("input"); linkInput.type = "url"; linkInput.placeholder = "Paste Google Drive link or https:// URL"; linkInput.id = "adVidLink-" + i;
    const importBtn = document.createElement("button"); importBtn.type = "button"; importBtn.className = "btn secondary"; importBtn.textContent = "Use link";
    importBtn.onclick = async () => {
      const sourceUrl = linkInput.value.trim();
      if (!sourceUrl) { adVideosSay("Paste a Google Drive link or https:// URL first.", true); return; }
      adVideosBusy = true; adVideosButtons(); prog.textContent = "Resolving link...";
      try {
        const res = demoMode ? { url: sourceUrl, label: "Demo link" } : await request("/api/hidi/landing-media-ad-videos-import", { sourceUrl });
        $("adVidUrl-"+i).value = res.url;
        if (![...$("adVidPick-"+i).options].some(o=>o.value===res.url)) $("adVidPick-"+i).add(new Option(res.label || "Imported link", res.url));
        $("adVidPick-"+i).value = res.url;
        renderAdPreviewMedia(previewBox, res.url, item.title || def.title);
        adVideosDirty = true; linkInput.value = ""; prog.textContent = "Link applied! Click Save & Publish Ad Videos."; adVideosSay("Link applied to card " + (i+1) + ". Click Save & Publish Ad Videos to make it live.");
      } catch (err) { prog.textContent = ""; adVideosSay(err.message || "Unable to use link", true); }
      finally { adVideosBusy = false; adVideosButtons(); }
    };
    importRow.append(linkInput, importBtn);
    uploadWrap.append(fileInput, uploadBtn, importRow, prog);

    const pickLbl = document.createElement("label"); pickLbl.textContent = "Choose media";
    const pickSel = document.createElement("select"); pickSel.id = "adVidPick-" + i;
    pickSel.add(new Option("Built-in (" + def.title + ")", def.videoUrl));
    for (const a of libAssets) {
      if (a.url && a.url !== def.videoUrl) pickSel.add(new Option((a.type === "image" ? "Photo: " : "Video: ") + (a.originalName || a.id), a.url));
    }
    if (item.videoUrl && ![...pickSel.options].some(o=>o.value===item.videoUrl)) pickSel.add(new Option("Current media", item.videoUrl));
    pickSel.value = item.videoUrl;
    const urlHidden = document.createElement("input"); urlHidden.type = "hidden"; urlHidden.id = "adVidUrl-" + i; urlHidden.value = item.videoUrl;
    pickSel.onchange = () => { urlHidden.value = pickSel.value; renderAdPreviewMedia(previewBox, pickSel.value, item.title || def.title); adVideosDirty = true; adVideosButtons(); adVideosSay("Unsaved changes — click Save & Publish Ad Videos."); };
    pickLbl.append(pickSel, urlHidden);

    const makeText = (lbl, id, val, max, req=false) => {
      const l = document.createElement("label"); l.textContent = lbl;
      const inp = document.createElement("input"); inp.type="text"; inp.id=id; inp.value=val; inp.maxLength=max; if(req) inp.required=true;
      l.append(inp); return l;
    };
    const hrefLbl = document.createElement("label"); hrefLbl.textContent = "Link destination";
    const hrefSel = document.createElement("select"); hrefSel.id = "adVidHref-" + i;
    for (const [val, text] of adLinkOptions) hrefSel.add(new Option(text, val));
    if (item.href && ![...hrefSel.options].some(o=>o.value===item.href)) hrefSel.add(new Option(item.href, item.href));
    hrefSel.value = item.href || def.href;
    hrefLbl.append(hrefSel);

    card.append(
      head,
      previewBox,
      uploadWrap,
      pickLbl,
      makeText("Category / eyebrow", "adVidEyebrow-"+i, item.eyebrow || def.eyebrow, 40),
      makeText("Card title", "adVidTitle-"+i, item.title || def.title, 60, true),
      makeText("Button label", "adVidCta-"+i, item.ctaLabel || def.ctaLabel, 40, true),
      hrefLbl
    );
    host.append(card);
  });
  adVideosDirty = false; adVideosLoaded = true; adVideosButtons();
}
async function loadAdVideos(){
  if (demoMode) { renderAdVideosForm(adVideosDefaults); adVideosSay("Demo mode preview."); return; }
  const r = await fetch("/api/hidi/landing-media-ad-videos", { cache:"no-store" });
  const d = await r.json().catch(()=>({}));
  if (!r.ok) throw new Error(d.message || "Unable to load ad videos");
  adVideosPrevious = d.previous; renderAdVideosForm(d.current); adVideosSay("Current ad videos loaded.");
}
async function saveAdVideosAction(action){
  if (adVideosBusy || !adVideosLoaded || demoMode) return;
  if (action==="publish" && !$("adVideosForm").reportValidity()) return;
  adVideosBusy = true; adVideosButtons(); adVideosSay("Saving ad videos...");
  try {
    const before = adVideosCurrent;
    const d = await request("/api/hidi/landing-media-ad-videos-"+action, action==="publish" ? adVideosFormValue() : {});
    adVideosPrevious = before;
    renderAdVideosForm(d.current);
    adVideosSay(action==="publish" ? "Published! Refresh the homepage to see the updated videos." : action==="restore" ? "Previous ad videos restored." : "Built-in ad videos restored.");
  } catch (err) { adVideosSay(err.message || "Unable to save ad videos", true); }
  finally { adVideosBusy = false; adVideosButtons(); }
}
$("adVideosForm").addEventListener("input", () => { adVideosDirty = true; adVideosButtons(); adVideosSay("Unsaved changes — click Save & Publish Ad Videos."); });
$("adVideosForm").addEventListener("submit", e => { e.preventDefault(); saveAdVideosAction("publish"); });
$("adVideosReset").onclick = () => saveAdVideosAction("reset");
$("adVideosRestore").onclick = () => saveAdVideosAction("restore");
`;

export const AD_VIDEOS_STOREFRONT_CSS =
  '.hidi-ad-reels{padding:clamp(18px,2.2vw,34px) clamp(14px,2.5vw,48px) clamp(26px,3.2vw,48px);background:#fbf6f2;color:#591d20;border-bottom:1px solid #eadfce;box-sizing:border-box}' +
  '.hidi-ad-reels__head{max-width:1760px;margin:0 auto clamp(12px,1.6vw,22px);text-align:center}' +
  '.hidi-ad-reels__eyebrow{margin:0 0 6px;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:clamp(10px,.78vw,12.5px);font-weight:600;letter-spacing:.18em;color:#7c5324;text-transform:uppercase}' +
  '.hidi-ad-reels__title{margin:0;font-family:Georgia,"Times New Roman",serif;font-size:clamp(24px,2.8vw,46px);font-weight:400;line-height:1.15;color:#591d20}' +
  '.hidi-ad-reels__title em{font-style:italic;color:#7a3134}' +
  '.hidi-ad-reels__grid{max-width:1760px;width:100%;margin:0 auto;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:clamp(10px,1.3vw,26px);align-items:stretch}' +
  '.hidi-ad-reel{position:relative;aspect-ratio:9/15;border-radius:clamp(12px,1.05vw,20px);overflow:hidden;border:1px solid #dfd2c0;background:#f3eae0;box-shadow:0 16px 34px rgba(89,29,32,.11);transform:translateZ(0)}' +
  '.hidi-ad-reel__poster{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}' +
  '.hidi-ad-reel video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;cursor:pointer;opacity:0;transition:opacity .22s ease}' +
  '.hidi-ad-reel video[data-ready="true"]{opacity:1}' +
  '.hidi-ad-reel__scrim{position:absolute;inset:0;background:linear-gradient(180deg,rgba(44,14,16,.08) 0%,rgba(44,14,16,0) 42%,rgba(44,14,16,.9) 100%);pointer-events:none}' +
  '.hidi-ad-reel__sound{position:absolute;top:clamp(8px,.8vw,14px);right:clamp(8px,.8vw,14px);z-index:3;width:clamp(32px,2.4vw,42px);height:clamp(32px,2.4vw,42px);min-width:32px;min-height:32px;display:grid;place-items:center;border-radius:999px;border:1px solid rgba(241,195,110,.45);background:rgba(44,14,16,.78);color:#fff8ef;cursor:pointer;transition:background .18s ease}' +
  '.hidi-ad-reel__sound:hover{background:rgba(89,29,32,.88)}' +
  '.hidi-ad-reel__body{position:absolute;inset:auto 0 0 0;z-index:2;padding:clamp(12px,1.1vw,20px) clamp(10px,.95vw,18px);display:grid;gap:5px;text-align:left}' +
  '.hidi-ad-reel__eyebrow{font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:clamp(9.5px,.72vw,12.5px);font-weight:700;letter-spacing:.14em;color:#f1c36e;text-transform:uppercase}' +
  '.hidi-ad-reel__name{margin:0;font-family:Georgia,"Times New Roman",serif;font-size:clamp(14.5px,1.25vw,23px);font-weight:400;line-height:1.2;color:#fff8ef}' +
  '.hidi-ad-reel__cta{justify-self:start;margin-top:4px;display:inline-flex;align-items:center;gap:5px;padding:clamp(6px,.5vw,9px) clamp(10px,.9vw,16px);border-radius:999px;background:rgba(255,248,239,.94);color:#591d20 !important;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:clamp(10.5px,.8vw,13.5px);font-weight:700;text-decoration:none;letter-spacing:.02em;box-shadow:0 4px 14px rgba(24,8,9,.28);transition:transform .16s ease,background .16s ease;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.hidi-ad-reel__cta:hover{background:#f1c36e;transform:translateY(-1px)}' +
  '.hidi-ad-reel__play{position:absolute;top:clamp(8px,.8vw,14px);left:clamp(8px,.8vw,14px);z-index:3;display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;border:1px solid rgba(241,195,110,.45);background:rgba(44,14,16,.78);color:#fff8ef;font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:10.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;pointer-events:none;transition:opacity .18s ease}' +
  '.hidi-ad-reel[data-playing="true"] .hidi-ad-reel__play{opacity:0}' +
  '@media (max-width:1023px){.hidi-ad-reels{padding:16px 0 22px}.hidi-ad-reels__head{padding-inline:16px;margin-bottom:12px}.hidi-ad-reels__grid{display:grid;grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:clamp(225px,35vw,290px);gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;padding:2px 16px 8px;-webkit-overflow-scrolling:touch;scrollbar-width:none}.hidi-ad-reels__grid::-webkit-scrollbar{display:none}.hidi-ad-reel{scroll-snap-align:center}.hidi-ad-reel__name{font-size:17px}.hidi-ad-reel__cta{font-size:11.5px;padding:7px 12px}}@media (max-width:760px){.hidi-ad-reels__grid{grid-auto-columns:min(74vw,290px)}}@media (max-width:300px){.hidi-ad-reels__grid{grid-auto-columns:calc(100vw - 24px);padding-inline:12px}.hidi-ad-reel__body{padding:11px}.hidi-ad-reel__name{font-size:14.5px}.hidi-ad-reel__cta{padding:6px 10px;font-size:11px}}@media (prefers-reduced-motion:reduce){.hidi-ad-reel__cta,.hidi-ad-reel__sound,.hidi-ad-reel__play{transition:none}}';

export const AD_VIDEOS_STOREFRONT_SCRIPT = `<script data-hidi-ad-reels-script="true">(()=>{
if(window.__hidiAdReelsInit)return;window.__hidiAdReelsInit=true;
const DEFAULTS=${DEFAULTS_JSON};
const CACHE_KEY="hidi_ad_videos_cache_v2";
const POSTER_BY_VIDEO={
  ...Object.fromEntries(DEFAULTS.items.filter(i=>i.posterUrl).map(i=>[i.videoUrl,i.posterUrl])),
  "/api/hidi/hero-asset/brand/hero/media/20261226/1798277336894-055a8ef9-b670-46a5-8d3e-e39d5c73a830.mp4":"/brand/reel-posters/daily-dose.webp?v=20261226"
};
function readCached(){try{const raw=localStorage.getItem(CACHE_KEY);if(!raw)return null;const parsed=JSON.parse(raw);return Array.isArray(parsed)&&parsed.length===5?parsed:null;}catch{return null;}}
function writeCached(items){try{localStorage.setItem(CACHE_KEY,JSON.stringify(items));}catch{}}
let current=readCached()||DEFAULTS.items,section=null,placing=false,reelObserver=null,bodyObs=null;
const iconMuted='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
const iconUnmuted='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function buildSection(items){
  const el=document.createElement("section");
  el.className="hidi-ad-reels";
  el.setAttribute("data-hidi-ad-reels","true");
  el.setAttribute("aria-label","HIDI campaign videos");
  el.innerHTML='<header class="hidi-ad-reels__head"><p class="hidi-ad-reels__eyebrow">IN THE SPOTLIGHT</p><h2 class="hidi-ad-reels__title">Your Style, <em>Your Story.</em></h2></header><div class="hidi-ad-reels__grid"></div>';
  syncCards(el,items);
  return el;
}
function startVideo(vid){
  if(!vid)return;
  const card=vid.closest(".hidi-ad-reel");
  const badge=card?.querySelector(".hidi-ad-reel__play");
  if(!vid.getAttribute("src") && vid.dataset.src){
    vid.preload="auto";
    vid.src=vid.dataset.src;
  }else if(vid.preload!=="auto"){
    vid.preload="auto";
  }
  if(card && vid.readyState<3 && !card.dataset.loadingTimer){
    card.dataset.loadingTimer=String(setTimeout(()=>{
      delete card.dataset.loadingTimer;
      if(card.dataset.inView==="true" && !vid.paused && vid.readyState<3){
        card.setAttribute("data-loading","true");
        if(badge)badge.textContent="Loading…";
      }
    },450));
  }
  vid.play().catch(()=>{
    clearTimeout(Number(card?.dataset.loadingTimer||"0"));
    if(card){delete card.dataset.loadingTimer;card.removeAttribute("data-loading");}
    if(badge)badge.textContent="▶ Play";
  });
}
function ensureObserver(host){
  if(reelObserver)reelObserver.disconnect();
  const reduced=typeof matchMedia==="function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cards=[...host.querySelectorAll(".hidi-ad-reel")];
  const warmVideo=vid=>{
    if(!vid||vid.getAttribute("src")||!vid.dataset.src)return;
    vid.preload="metadata";
    vid.src=vid.dataset.src;
  };
  const queueStart=(card,vid)=>{
    if(!card||!vid||vid.dataset.userPaused==="true")return;
    warmVideo(vid);
    const idx=Number(card.dataset.reelIdx||"0");
    if(idx===0){startVideo(vid);return;}
    clearTimeout(Number(card.dataset.staggerTimer||"0"));
    const tid=setTimeout(()=>{
      delete card.dataset.staggerTimer;
      if(card.dataset.inView==="true"&&!document.hidden&&vid.paused&&vid.dataset.userPaused!=="true")startVideo(vid);
    },Math.min(480,idx*120));
    card.dataset.staggerTimer=String(tid);
  };
  if(typeof IntersectionObserver==="undefined"){
    if(!reduced && !document.hidden){
      cards.forEach(card=>{card.dataset.inView="true";queueStart(card,card.querySelector("video"));});
    }
    return;
  }
  reelObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      const vid=entry.target.querySelector("video");
      if(!vid)return;
      if(entry.isIntersecting){
        warmVideo(vid);
        entry.target.dataset.inView="true";
        if(!reduced && !document.hidden && vid.paused && vid.dataset.userPaused!=="true"){
          queueStart(entry.target,vid);
        }
      }else{
        delete entry.target.dataset.inView;
        clearTimeout(Number(entry.target.dataset.staggerTimer||"0"));
        delete entry.target.dataset.staggerTimer;
        clearTimeout(Number(entry.target.dataset.loadingTimer||"0"));
        delete entry.target.dataset.loadingTimer;
        if(!vid.paused){
          vid.pause();
          entry.target.removeAttribute("data-playing");
        }
      }
    });
  },{rootMargin:"320px 0px",threshold:0.08});
  cards.forEach(card=>reelObserver.observe(card));
}
function syncCards(host,items){
  const grid=host.querySelector(".hidi-ad-reels__grid");
  if(!grid)return;
  const sig=JSON.stringify(items);
  if(host.dataset.sig===sig && grid.children.length===items.length)return;
  host.dataset.sig=sig;
  grid.replaceChildren();
  const fineHover=typeof matchMedia==="function" && matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduced=typeof matchMedia==="function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  items.forEach((item,idx)=>{
    const card=document.createElement("article");
    card.className="hidi-ad-reel";
    card.dataset.reelIdx=String(idx);
    const rawUrl=String(item.videoUrl||"");
    const isImageCard=/\\.(?:jpe?g|png|webp|avif)(?:[?#]|$)/i.test(rawUrl);
    if(isImageCard){
      const img=document.createElement("img");
      img.className="hidi-ad-reel__poster";
      img.src=rawUrl;
      img.width=540;img.height=900;
      img.alt=item.title||("HIDI spotlight "+(idx+1));
      img.loading="lazy";img.decoding="async";img.draggable=false;
      const scrim=document.createElement("div");scrim.className="hidi-ad-reel__scrim";scrim.setAttribute("aria-hidden","true");
      const body=document.createElement("div");body.className="hidi-ad-reel__body";
      body.innerHTML='<span class="hidi-ad-reel__eyebrow">'+esc(item.eyebrow)+'</span><h3 class="hidi-ad-reel__name">'+esc(item.title)+'</h3><a class="hidi-ad-reel__cta" href="'+esc(item.href)+'">'+esc(item.ctaLabel)+' <span aria-hidden="true">↗</span></a>';
      card.append(img,scrim,body);
      grid.append(card);
      return;
    }
    const realPoster=POSTER_BY_VIDEO[rawUrl]||(item.posterUrl&&!String(item.posterUrl).startsWith("/products/")?item.posterUrl:"");
    const cacheBustedUrl=/^\\/api\\/hidi\\/hero-asset\\/brand\\/hero\\/media\\/.+\\.mp4$/i.test(rawUrl)?rawUrl+"?v=opt720":rawUrl;
    const targetSrc=cacheBustedUrl && !realPoster && !cacheBustedUrl.includes("#") ? cacheBustedUrl+"#t=0.01" : cacheBustedUrl;
    if(realPoster){
      const img=document.createElement("img");
      img.className="hidi-ad-reel__poster";
      img.src=realPoster;
      img.width=540;img.height=900;
      img.alt=item.title||("HIDI campaign video "+(idx+1));
      img.loading="eager";
      if(idx<=1)img.fetchPriority="high";
      img.decoding="async";
      img.draggable=false;
      card.append(img);
    }
    const vid=document.createElement("video");
    vid.dataset.src=targetSrc;
    vid.muted=true;vid.defaultMuted=true;vid.loop=true;vid.playsInline=true;
    if(!realPoster && targetSrc){vid.preload="metadata";vid.src=targetSrc;vid.onloadedmetadata=()=>{if(vid.paused&&vid.currentTime<0.01)try{vid.currentTime=0.01;}catch{}};}else{vid.preload="none";}
    vid.setAttribute("controlsList","nodownload noplaybackrate");
    vid.disablePictureInPicture=true;
    if("disableRemotePlayback" in vid)vid.disableRemotePlayback=true;
    vid.draggable=false;
    vid.setAttribute("aria-label",item.title||("HIDI campaign video "+(idx+1)));
    const track=document.createElement("track");
    track.kind="captions";track.srclang="en";track.label="English";
    track.src="data:text/vtt;charset=utf-8,WEBVTT%0A%0A";
    track.default=true;
    vid.append(track);
    const reveal=()=>{if(vid.dataset.ready!=="true" && vid.readyState>=2 && vid.videoWidth>0)vid.dataset.ready="true";};
    const revealOnFrame=()=>{
      if(typeof vid.requestVideoFrameCallback==="function"){
        vid.requestVideoFrameCallback(()=>reveal());
      }else{
        requestAnimationFrame(()=>reveal());
      }
    };
    const playBadge=document.createElement("span");
    playBadge.className="hidi-ad-reel__play";
    playBadge.setAttribute("aria-hidden","true");
    playBadge.textContent="▶ Play";
    const scrim=document.createElement("div");scrim.className="hidi-ad-reel__scrim";scrim.setAttribute("aria-hidden","true");
    const sound=document.createElement("button");sound.type="button";sound.className="hidi-ad-reel__sound";sound.innerHTML=iconMuted;
    sound.setAttribute("aria-label","Unmute video "+(idx+1));sound.setAttribute("aria-pressed","false");
    sound.onclick=()=>{
      const nextUnmuted=vid.muted;
      host.querySelectorAll("video").forEach((other,oIdx)=>{
        if(other!==vid){other.muted=true;const btn=other.parentElement?.querySelector(".hidi-ad-reel__sound");if(btn){btn.innerHTML=iconMuted;btn.setAttribute("aria-pressed","false");btn.setAttribute("aria-label","Unmute video "+(oIdx+1));}}
      });
      vid.muted=!nextUnmuted;
      if(nextUnmuted){delete vid.dataset.userPaused;startVideo(vid);}
      sound.innerHTML=vid.muted?iconMuted:iconUnmuted;
      sound.setAttribute("aria-pressed",vid.muted?"false":"true");
      sound.setAttribute("aria-label",(vid.muted?"Unmute":"Mute")+" video "+(idx+1));
    };
    vid.onloadeddata=()=>{if(!realPoster)reveal();};
    vid.ontimeupdate=()=>{if(!vid.paused && vid.currentTime>0)reveal();};
    vid.onwaiting=()=>{if(vid.paused||card.dataset.loadingTimer)return;card.dataset.loadingTimer=String(setTimeout(()=>{delete card.dataset.loadingTimer;if(!vid.paused&&vid.readyState<3){card.setAttribute("data-loading","true");playBadge.textContent="Loading…";}},450));};
    vid.onplaying=()=>{clearTimeout(Number(card.dataset.loadingTimer||"0"));delete card.dataset.loadingTimer;revealOnFrame();card.removeAttribute("data-loading");playBadge.textContent="▶ Play";card.setAttribute("data-playing","true");};
    vid.onpause=()=>{clearTimeout(Number(card.dataset.loadingTimer||"0"));delete card.dataset.loadingTimer;card.removeAttribute("data-loading");if(card.dataset.inView==="true"&&!document.hidden&&vid.dataset.userPaused!=="true"){startVideo(vid);return;}playBadge.textContent="▶ Play";card.removeAttribute("data-playing");};
    vid.onerror=()=>{card.removeAttribute("data-loading");playBadge.textContent="▶ Retry";card.removeAttribute("data-playing");};
    if(fineHover && !reduced){
      card.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"&&!document.hidden&&vid.paused)startVideo(vid);});
    }
    vid.onclick=()=>{if(vid.paused){delete vid.dataset.userPaused;startVideo(vid);}else{sound.click();}};
    const body=document.createElement("div");body.className="hidi-ad-reel__body";
    body.innerHTML='<span class="hidi-ad-reel__eyebrow">'+esc(item.eyebrow)+'</span><h3 class="hidi-ad-reel__name">'+esc(item.title)+'</h3><a class="hidi-ad-reel__cta" href="'+esc(item.href)+'">'+esc(item.ctaLabel)+' <span aria-hidden="true">↗</span></a>';
    card.append(vid,scrim,playBadge,sound,body);
    grid.append(card);
  });
  ensureObserver(host);
}
function syncHeroDims(){
  document.querySelectorAll("img.hero-live-media").forEach(img=>{
    if(!img.hasAttribute("width"))img.setAttribute("width","2560");
    if(!img.hasAttribute("height"))img.setAttribute("height","1067");
    if(!img.hasAttribute("decoding"))img.decoding="async";
  });
}
function place(){
  if(placing || location.pathname!=="/")return;
  syncHeroDims();
  const hero=document.querySelector('section.hero--campaign,section.hero[aria-labelledby="hero-title"]');
  if(!hero)return;
  const offer=document.querySelector('[data-hidi-offer-strip]');
  const anchor=(offer && offer.parentElement===hero.parentElement)?offer:hero;
  placing=true;
  try{
    if(!section || !section.isConnected){
      section=document.querySelector('[data-hidi-ad-reels="true"]') || buildSection(current);
    }else{
      syncCards(section,current);
    }
    if(section.previousElementSibling!==anchor)anchor.after(section);
  }finally{placing=false;}
}
function rewriteLandingMediaWebp(rawText){
  return rawText.replace(/(\\/api\\/hidi\\/hero-asset\\/brand\\/landing-media\\/[^"'\\s?]+\\.(?:png|jpe?g))(?=["'])/gi,"$1?v=webp2");
}
if(typeof window.fetch==="function" && !window.__hidiFetchLandingWrapped){
  window.__hidiFetchLandingWrapped=true;
  const origFetch=window.fetch.bind(window);
  let landingTextPromise=null;
  window.fetch=(input,init)=>{
    const rawUrl=typeof input==="string"?input:(input&&typeof input.url==="string"?input.url:"");
    if(rawUrl && (!init||!init.method||String(init.method).toUpperCase()==="GET")){
      try{
        const u=new URL(rawUrl,location.origin);
        if(u.origin===location.origin && u.pathname==="/api/hidi/landing-media-config"){
          if(!landingTextPromise){
            landingTextPromise=origFetch(input,init).then(async r=>{
              if(!r.ok)throw new Error("cfg");
              const body=rewriteLandingMediaWebp(await r.text());
              return {status:r.status,statusText:r.statusText,body};
            }).catch(e=>{landingTextPromise=null;throw e;});
          }
          return landingTextPromise.then(p=>new Response(p.body,{status:p.status,statusText:p.statusText,headers:{"content-type":"application/json"}}));
        }
      }catch{}
    }
    return origFetch(input,init);
  };
}
async function loadConfig(){
  if(location.pathname!=="/")return;
  try{
    window.__hidiLandingConfigPromise=window.__hidiLandingConfigPromise||fetch("/api/hidi/landing-media-config",{cache:"no-store"}).then(r=>r.ok?r.json():null);
    const d=await window.__hidiLandingConfigPromise;
    if(Array.isArray(d?.adVideos?.items) && d.adVideos.items.length===5){
      current=d.adVideos.items;
      writeCached(current);
      place();
    }
  }catch{}
}
function boot(){
  place();loadConfig();
  document.addEventListener("visibilitychange",()=>{if(!section)return;if(document.hidden){section.querySelectorAll("video").forEach(v=>v.pause());}else if(!matchMedia?.("(prefers-reduced-motion: reduce)")?.matches){section.querySelectorAll('.hidi-ad-reel[data-in-view="true"] video').forEach(v=>{if(v.paused&&v.dataset.userPaused!=="true")startVideo(v);});}});
  bodyObs=new MutationObserver(()=>{syncHeroDims();if(!placing && (!section || !section.isConnected || section.previousElementSibling!==document.querySelector('[data-hidi-offer-strip],section.hero--campaign,section.hero[aria-labelledby="hero-title"]')))place();});
  bodyObs.observe(document.body,{childList:true,subtree:true});
  setTimeout(()=>{if(bodyObs && section && section.isConnected)bodyObs.disconnect();},8000);
}
boot();
window.addEventListener("pageshow",place);
})();</script>`;
