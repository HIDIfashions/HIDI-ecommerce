"""Guarded Azure rollout for Twin Tales, responsive Hero, and automatic Silver Coin Gifts."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import time
import urllib.error
import urllib.request

HERE = Path(__file__).resolve().parent
PRIVATE = Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "hidi-twin-tales-private"
EVIDENCE = Path("evidence/twin-tales-hero")
REGISTRY = "acrhidiprod0927.azurecr.io"
ACR_NAME = "acrhidiprod0927"
GROUP = "rg-hidi-prod"
BASE_URL = "https://hidiindia.com"


def setup():
    PRIVATE.mkdir(parents=True, exist_ok=True)
    EVIDENCE.mkdir(parents=True, exist_ok=True)


def run_key():
    return f"{os.environ['GITHUB_RUN_ID']}-{os.environ.get('GITHUB_RUN_ATTEMPT', '1')}"


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True)


def normalize_preserved(data):
    p = data["properties"]
    container = p["template"]["containers"][0]
    cfg = p.get("configuration", {})
    ingress = cfg.get("ingress", {})
    env_items = []
    for item in container.get("env") or []:
        entry = {k: v for k, v in item.items() if v is not None}
        # Azure CLI may serialize an absent value as "" or null on retained secretRefs.
        if entry.get("secretRef") and entry.get("value") == "":
            entry.pop("value", None)
        env_items.append(entry)
    resources = container.get("resources")
    if isinstance(resources, dict):
        resources = {k: v for k, v in resources.items() if k != "ephemeralStorage"}
        if isinstance(resources.get("cpu"), (int, float)) and not isinstance(resources.get("cpu"), bool):
            resources["cpu"] = float(resources["cpu"])
    return {
        "env": sorted(env_items, key=lambda x: x["name"]),
        "resources": resources,
        "secretNames": sorted(s.get("name", "") for s in (cfg.get("secrets") or [])),
        "external": ingress.get("external"),
        "targetPort": ingress.get("targetPort"),
        "identity": data.get("identity") or {},
    }


def settings_parts(preserved):
    return {
        k: hashlib.sha256(json.dumps(v, sort_keys=True).encode()).hexdigest()
        for k, v in preserved.items()
    }


def settings_diff_summary(before_state, after_state):
    b_parts = before_state.get("settingsParts") or {}
    a_parts = after_state.get("settingsParts") or {}
    changed_keys = [k for k in sorted(b_parts.keys() | a_parts.keys()) if b_parts.get(k) != a_parts.get(k)]
    b_env = set(before_state.get("envNames") or [])
    a_env = set(after_state.get("envNames") or [])
    details = []
    if changed_keys:
        details.append(f"keys={changed_keys}")
    if b_env != a_env:
        details.append(f"addedEnv={sorted(a_env - b_env)} removedEnv={sorted(b_env - a_env)}")
    return " ".join(details)


def az_show(app):
    raw = subprocess.check_output(
        ["az", "containerapp", "show", "-g", GROUP, "-n", app, "--only-show-errors", "-o", "json"],
        text=True,
    )
    data = json.loads(raw)
    p = data["properties"]
    container = p["template"]["containers"][0]
    cfg = p.get("configuration", {})
    ingress = cfg.get("ingress", {})
    preserved = normalize_preserved(data)
    settings_hash = hashlib.sha256(json.dumps(preserved, sort_keys=True).encode()).hexdigest()
    return {
        "image": container["image"],
        "containers": len(p["template"]["containers"]),
        "mode": cfg["activeRevisionsMode"],
        "latest": p["latestRevisionName"],
        "ready": p.get("latestReadyRevisionName"),
        "traffic": ingress.get("traffic", []),
        "settingsHash": settings_hash,
        "settingsParts": settings_parts(preserved),
        "envNames": [e["name"] for e in preserved["env"]],
    }


def wait_ready(app, expected_image):
    for _ in range(60):
        st = az_show(app)
        if st["image"] == expected_image and st["latest"] and st["latest"] == st["ready"]:
            if st["mode"] == "Multiple":
                subprocess.run(
                    [
                        "az", "containerapp", "ingress", "traffic", "set",
                        "-g", GROUP, "-n", app, "--revision-weight", f"{st['ready']}=100",
                        "--only-show-errors", "-o", "none",
                    ],
                    check=True,
                )
            return az_show(app)
        time.sleep(10)
    raise RuntimeError(f"{app} did not become ready with {expected_image}")


def extract(image, root, pull=False):
    if pull:
        docker("pull", image)
    cid = docker("create", image).strip()
    try:
        root.mkdir(parents=True, exist_ok=True)
        subprocess.run(["docker", "cp", f"{cid}:/app/.", str(root)], check=True)
    finally:
        docker("rm", cid)


def fingerprints(root):
    res = {}
    for item in root.rglob("*"):
        if item.is_symlink():
            res[item.relative_to(root).as_posix()] = ("link", os.readlink(item))
        elif item.is_file():
            res[item.relative_to(root).as_posix()] = ("file", hashlib.sha256(item.read_bytes()).hexdigest())
    return res


def auth_file():
    return Path(os.environ.get("DOCKER_CONFIG", str(Path.home() / ".docker"))) / "config.json"


def capture():
    setup()
    before = {}
    backups = {}
    key = run_key()
    for app_key, app_name in [("api", "hidi-api"), ("web", "hidi-web")]:
        st = az_show(app_name)
        assert st["containers"] == 1 and st["latest"] == st["ready"] and st["ready"], f"{app_name} is not settled"
        if st["mode"] == "Multiple":
            assert len(st["traffic"]) == 1 and st["traffic"][0].get("weight") == 100
        before[app_name] = st
        backup_tag = f"{REGISTRY}/{app_name}:backup-twin-tales-{key}"
        subprocess.run(
            ["skopeo", "copy", "--all", "--preserve-digests", "--authfile", str(auth_file()), f"docker://{st['image']}", f"docker://{backup_tag}"],
            check=True,
        )
        backups[app_name] = backup_tag
    (PRIVATE / "before.json").write_text(json.dumps(before, indent=2))
    (EVIDENCE / "before.json").write_text(json.dumps({"backups": backups, "images": {k: v["image"] for k, v in before.items()}}, indent=2))
    print("CAPTURED:", json.dumps({k: v["image"] for k, v in before.items()}))


def optimize_hero_videos(web_overlay):
    if not shutil.which("ffmpeg"):
        print("SKIP video optimization: ffmpeg not installed", flush=True)
        return
    video_subpaths = set()
    for cfg_path in ("/api/hidi/landing-media-config", "/api/hidi/hero-config"):
        try:
            code, raw = http_get(cfg_path)
            if code != 200:
                continue
            cfg = json.loads(raw)
            items = []
            if isinstance(cfg.get("adVideos"), dict) and isinstance(cfg["adVideos"].get("items"), list):
                items.extend(cfg["adVideos"]["items"])
            if isinstance(cfg.get("items"), list):
                items.extend(cfg["items"])
            for item in items:
                if not isinstance(item, dict):
                    continue
                for key in ("videoUrl", "url"):
                    val = item.get(key)
                    if isinstance(val, str) and val.startswith("/api/hidi/hero-asset/") and val.lower().endswith(".mp4"):
                        sub = val[len("/api/hidi/hero-asset/"):].lstrip("/")
                        if ".." not in sub:
                            video_subpaths.add(sub)
        except Exception as err:
            print(f"Video discovery warning ({cfg_path}): {err}", flush=True)
    if not video_subpaths:
        return
    work_dir = PRIVATE / "video-opt"
    work_dir.mkdir(parents=True, exist_ok=True)
    out_root = web_overlay / "dist/brand/optimized-hero-media"
    for sub in sorted(video_subpaths):
        src_tmp = work_dir / Path(sub).name
        dest = out_root / sub
        dest.parent.mkdir(parents=True, exist_ok=True)
        try:
            req = urllib.request.Request(f"{BASE_URL}/api/hidi/hero-asset/{sub}", headers={"User-Agent": "HIDI-Release-VideoOpt/1.0"})
            with urllib.request.urlopen(req, timeout=120) as resp, src_tmp.open("wb") as fh:
                shutil.copyfileobj(resp, fh)
            raw_size = src_tmp.stat().st_size
            subprocess.run(
                [
                    "ffmpeg", "-y", "-v", "error", "-i", str(src_tmp),
                    "-vf", "scale='if(gt(iw,ih),min(1280,iw),min(720,iw))':-2",
                    "-c:v", "libx264", "-profile:v", "high", "-level", "4.0",
                    "-pix_fmt", "yuv420p", "-preset", "fast", "-crf", "23",
                    "-maxrate", "1600k", "-bufsize", "3200k",
                    "-g", "48", "-keyint_min", "24", "-movflags", "+faststart",
                    "-c:a", "aac", "-b:a", "96k", str(dest),
                ],
                check=True,
            )
            opt_size = dest.stat().st_size
            if opt_size >= raw_size:
                dest.unlink(missing_ok=True)
                print(f"KEEP raw {sub}: {raw_size / 1048576:.2f} MB <= {opt_size / 1048576:.2f} MB", flush=True)
            else:
                print(f"OPTIMIZED {sub}: {raw_size / 1048576:.2f} MB -> {opt_size / 1048576:.2f} MB", flush=True)
        except Exception as err:
            dest.unlink(missing_ok=True)
            print(f"Video optimization skipped for {sub}: {err}", flush=True)


def compose():
    setup()
    before = json.loads((PRIVATE / "before.json").read_text())
    key = run_key()
    images_out = {}

    # 1. Compose API overlay preserving all live non-target runtime overlays (offers-engine.mjs, controller, etc.)
    api_base_img = before["hidi-api"]["image"]
    api_dir = PRIVATE / "api"
    api_base, api_overlay, api_cand = api_dir / "base", api_dir / "overlay", api_dir / "cand"
    extract(api_base_img, api_base, pull=True)
    prisma_js = sorted(p.as_posix() for p in Path("apps/api/dist/generated/prisma").rglob("*.js"))
    plan_raw = subprocess.check_output(
        [
            "node",
            str(HERE / "patch-api.mjs"),
            str(api_base),
            str(api_overlay),
            "apps/api/dist/checkout/silver-coin-gift.js",
            "apps/api/dist/checkout/shipping-policy.js",
            "apps/api/dist/admin/admin-inventory.service.js",
            "apps/api/dist/app.module.js",
            "apps/api/dist/reviews/reviews.controller.js",
            "apps/api/dist/reviews/reviews.service.js",
            "apps/api/dist/delhivery/delhivery.service.js",
            "apps/api/dist/delhivery/tracking-evidence.js",
            "apps/api/dist/delhivery/delhivery-sync.service.js",
            "apps/api/dist/order-notifications/order-notification.module.js",
            "apps/api/dist/order-notifications/order-notification.service.js",
            "apps/api/dist/order-notifications/order-notification.store.js",
            "apps/api/dist/account/account.module.js",
            "apps/api/dist/account/account.controller.js",
            "apps/api/dist/account/account.service.js",
            "apps/api/dist/carts/carts.controller.js",
            "apps/api/dist/carts/carts.service.js",
            "apps/api/dist/cart-reminders/cart-reminder-message.js",
            "apps/api/dist/cart-reminders/cart-reminder.sender.js",
            "apps/api/dist/cart-reminders/cart-reminder.store.js",
            "apps/api/dist/cart-reminders/cart-reminder.service.js",
            "apps/api/dist/cart-reminders/cart-reminder.controller.js",
            "apps/api/dist/cart-reminders/cart-reminder.module.js",
            *prisma_js,
        ],
        text=True,
    )
    api_plan = json.loads(plan_raw)
    assert api_plan["passed"]
    for rel in api_plan["allowedFiles"]:
        subprocess.run(["node", "--check", str(api_overlay / rel)], check=True)
    api_tag = f"{REGISTRY}/hidi-api:twin-tales-{key}"
    (api_dir / "Dockerfile").write_text(f"FROM {api_base_img}\nCOPY --chown=node:node overlay/ /app/\n")
    subprocess.run(["docker", "build", "--pull=false", "-t", api_tag, str(api_dir)], check=True)
    extract(api_tag, api_cand)
    old_fp, new_fp = fingerprints(api_base), fingerprints(api_cand)
    delta_api = {k for k in old_fp.keys() | new_fp.keys() if old_fp.get(k) != new_fp.get(k)}
    assert delta_api <= set(api_plan["allowedFiles"]), f"Unexpected API changes: {sorted(delta_api)}"
    if delta_api:
        subprocess.run(["docker", "push", api_tag], check=True)
        api_digest = subprocess.check_output(
            ["az", "acr", "repository", "show", "--name", ACR_NAME, "--image", f"hidi-api:twin-tales-{key}", "--query", "digest", "-o", "tsv", "--only-show-errors"],
            text=True,
        ).strip()
        images_out["hidi-api"] = f"{REGISTRY}/hidi-api@{api_digest}"
    else:
        images_out["hidi-api"] = api_base_img

    # 2. Compose Web overlay preserving dist/, server.mjs, hero-media.mjs, offers/, typography/, pricing/, admin-tools/
    web_base_img = before["hidi-web"]["image"]
    web_dir = PRIVATE / "web"
    web_base, web_overlay, web_cand = web_dir / "base", web_dir / "overlay", web_dir / "cand"
    extract(web_base_img, web_base, pull=True)
    index_bundles = list((web_base / "dist/assets").glob("index-*.js"))
    index_html_path = web_base / "dist/index.html"
    index_html_text = index_html_path.read_text(encoding="utf-8", errors="ignore") if index_html_path.is_file() else ""
    if (
        not index_bundles
        or not any('"twin-tales":"/collections/twin-tales"' in p.read_text(encoding="utf-8", errors="ignore") for p in index_bundles)
        or 'data-hidi-ad-reels-script="true"' not in index_html_text
    ):
        fallback_digest = subprocess.check_output(
            ["az", "acr", "repository", "show", "--name", ACR_NAME, "--image", "hidi-web:twin-tales-52286664137-1", "--query", "digest", "-o", "tsv", "--only-show-errors"],
            text=True,
        ).strip()
        web_base_img = f"{REGISTRY}/hidi-web@{fallback_digest}"
        print(f"RECOVERING clean web base image: {web_base_img}", flush=True)
        shutil.rmtree(web_base)
        extract(web_base_img, web_base, pull=True)

    # Fresh Next.js standalone build output
    standalone_web = Path("apps/web/.next/standalone/apps/web")
    static_web = Path("apps/web/.next/static")
    assert (standalone_web / "server.js").is_file() and (standalone_web / ".next").is_dir(), "Missing Next build"
    next_target = web_overlay / "apps/web"
    next_target.mkdir(parents=True, exist_ok=True)
    shutil.copytree(standalone_web / ".next", next_target / ".next", symlinks=True, dirs_exist_ok=True)
    shutil.copyfile(standalone_web / "server.js", next_target / "server.js")
    shutil.copytree(static_web, next_target / ".next/static", symlinks=True, dirs_exist_ok=True)
    brand_src = Path("apps/web/public/brand")
    shutil.copytree(brand_src, next_target / "public/brand", dirs_exist_ok=True)
    shutil.copyfile(Path("apps/web/public/favicon.ico"), next_target / "public/favicon.ico")
    dist_brand = web_overlay / "dist/brand"
    shutil.copytree(brand_src, dist_brand, dirs_exist_ok=True)
    shutil.copyfile(Path("apps/web/public/favicon.ico"), web_overlay / "dist/favicon.ico")
    (web_overlay / "dist/assets/images").mkdir(parents=True, exist_ok=True)
    shutil.copyfile(brand_src / "hidi-logo-header-compact.png", web_overlay / "dist/assets/images/hidi-logo.png")
    media_perf = web_overlay / "dist/media-performance/assets"
    media_perf.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(brand_src / "hidi-logo-header-compact.png", media_perf / "logo-34417d2c676e3317.png")
    for icon_src, icon_dest in [
        ("hidi-icon-16.png", "icon-68a8b9e43cf275d3-16.png"),
        ("hidi-icon-32.png", "icon-21736103e57d5b3d-32.png"),
        ("hidi-icon-48.png", "icon-e85094882e7085e6-48.png"),
        ("hidi-icon-64.png", "icon-a6026c98e1ace102-64.png"),
    ]:
        shutil.copyfile(brand_src / icon_src, media_perf / icon_dest)
    for sz in (180, 192, 512):
        shutil.copyfile(brand_src / f"hidi-brand-{sz}.png", web_overlay / f"dist/hidi-brand-full-20260929-r4-{sz}.png")
    manifest_path = web_base / "dist/site.webmanifest"
    if manifest_path.is_file():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        manifest["icons"] = [
            {"src": "/brand/hidi-brand-192.png?v=20261224d", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "/brand/hidi-brand-512.png?v=20261224d", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        ]
        (web_overlay / "dist/site.webmanifest").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    # Pre-optimize active hero/spotlight MP4 reels into fast-start 720p H.264 for zero-stutter playback
    optimize_hero_videos(web_overlay)

    # Patch live dist/ (Twin Tales drawer/footer/routes + Responsive uploaded hero CSS)
    web_plan_raw = subprocess.check_output(["node", str(HERE / "patch-runtime.mjs"), str(web_base), str(web_overlay)], text=True)
    web_plan = json.loads(web_plan_raw)
    assert web_plan["passed"]
    for rel in web_plan["allowedFiles"]:
        if rel.endswith((".js", ".mjs")):
            subprocess.run(["node", "--check", str(web_overlay / rel)], check=True)

    web_tag = f"{REGISTRY}/hidi-web:twin-tales-{key}"
    (web_dir / "Dockerfile").write_text(f"FROM {web_base_img}\nCOPY --chown=node:node overlay/ /app/\n")
    subprocess.run(["docker", "build", "--pull=false", "-t", web_tag, str(web_dir)], check=True)
    extract(web_tag, web_cand)
    for protected in ["server.mjs"]:
        assert (web_base / protected).read_bytes() == (web_cand / protected).read_bytes(), f"{protected} changed unexpectedly"
    subprocess.run(["docker", "push", web_tag], check=True)
    web_digest = subprocess.check_output(
        ["az", "acr", "repository", "show", "--name", ACR_NAME, "--image", f"hidi-web:twin-tales-{key}", "--query", "digest", "-o", "tsv", "--only-show-errors"],
        text=True,
    ).strip()
    images_out["hidi-web"] = f"{REGISTRY}/hidi-web@{web_digest}"

    (PRIVATE / "published.json").write_text(json.dumps(images_out, indent=2))
    (EVIDENCE / "published.json").write_text(json.dumps(images_out, indent=2))
    print("PUBLISHED:", json.dumps(images_out))


def http_get(path, headers=None):
    req = urllib.request.Request(
        BASE_URL + path,
        headers={"Cache-Control": "no-cache", "User-Agent": "HIDI-Release-Check/1.0", **(headers or {})},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        return 599, str(e)


def rollback(before, changed):
    for app in reversed(changed):
        try:
            subprocess.run(
                ["az", "containerapp", "update", "-g", GROUP, "-n", app, "--image", before[app]["image"], "--only-show-errors", "-o", "none"],
                check=True,
            )
            wait_ready(app, before[app]["image"])
        except Exception as err:
            print(f"Rollback warning for {app}: {err}")


def apply():
    setup()
    before = json.loads((PRIVATE / "before.json").read_text())
    published = json.loads((PRIVATE / "published.json").read_text())
    changed = []
    try:
        for app in ["hidi-api", "hidi-web"]:
            if published[app] == before[app]["image"]:
                print(f"SKIP {app}: image unchanged ({published[app]})")
                continue
            cur = az_show(app)
            assert cur["image"] == before[app]["image"] and cur["settingsHash"] == before[app]["settingsHash"], (
                f"{app} changed externally {settings_diff_summary(before[app], cur)}".strip()
            )
            changed.append(app)
            subprocess.run(
                ["az", "containerapp", "update", "-g", GROUP, "-n", app, "--image", published[app], "--only-show-errors", "-o", "none"],
                check=True,
            )
            st = wait_ready(app, published[app])
            assert st["settingsHash"] == before[app]["settingsHash"], (
                f"{app} settingsHash changed {settings_diff_summary(before[app], st)}".strip()
            )

        # Live verification against https://hidiindia.com
        for attempt in range(12):
            s_home, home_html = http_get("/")
            s_about, about_html = http_get("/about")
            s_work, work_html = http_get("/collections/work-wear")
            s_casual, casual_html = http_get("/collections/casual-wear")
            s_occasional, occasional_html = http_get("/collections/occasional-wear")
            s_ananya, ananya_html = http_get("/collections/ananyas-pick")
            s_all, all_html = http_get("/collections/all")
            s_twin, twin_html = http_get("/collections/twin-tales")
            s_offers, offers_html = http_get("/offers")
            s_account, account_html = http_get("/account")
            s_prefs, _ = http_get("/account/preferences")
            s_prod, prod_body = http_get("/api/store/products/featured")
            featured_slug = json.loads(prod_body)[0]["slug"] if s_prod == 200 and prod_body.startswith("[") and json.loads(prod_body) else ""
            s_pdp, pdp_html = http_get(f"/products/{featured_slug}") if featured_slug else (0, "")
            s_twin_api, twin_api_body = http_get("/api/store/products?category=twin-tales")
            s_sitemap, sitemap_xml = http_get("/sitemap.xml")
            s_landing_cfg, landing_cfg = http_get("/api/hidi/landing-media-config")
            s_admin, _ = http_get("/api/admin/dashboard/overview", headers={"Cookie": "hidi_admin_access=invalid-probe"})
            ok = (
                s_home == 200
                and "max-height:none !important" in home_html
                and "padding-top:calc(var(--header-height,88px) + 38px)" in home_html
                and 'data-hidi-top-marquee="true"' in home_html
                and 'data-hidi-ad-reels-script="true"' in home_html
                and s_landing_cfg == 200 and '"adVideos"' in landing_cfg and '"ad-video-5"' in landing_cfg and '"/collections/twin-tales"' in landing_cfg
                and "WELCOME250" in home_html
                and "Trending kurti sets for women" in home_html
                and "Latest Women Indian Wear Online | HIDI India" in home_html
                and "hidi-logo-header-compact.png?v=20261224d" in home_html
                and s_about == 200
                and "hidi-logo-header-compact.png?v=20261224d" in about_html
                and "About HIDI India | Women's Ethnic Fashion Brand" in about_html
                and "Modern ethnic fashion for women" in about_html
                and s_work == 200
                and "Shop Women's Workwear Ethnic Wear Online | HIDI" in work_html
                and "Buy Office Wear Kurtas Online" in work_html
                and s_casual == 200
                and "Women's Casual Wear Kurta Sets Online | HIDI India" in casual_html
                and "Daily Wear Kurta Sets for Women" in casual_html
                and s_occasional == 200
                and "Women's Ethnic Occasion Wear &amp; Anarkali Sets | HIDI" in occasional_html
                and "Party Wear Kurta Sets for Women" in occasional_html
                and s_ananya == 200
                and "Buy Designer kurta sets for women Online | HIDI INDIA" in ananya_html
                and "Three piece kurta sets for women" in ananya_html
                and s_all == 200 and "Shop All" in all_html and "mobileCardAddButton" in all_html
                and s_twin == 200
                and "Twin Tales" in twin_html
                and "Stylish Women's Co-ord Sets &amp; Kurta Sets | HIDI India" in twin_html
                and "Ethnic co-ord sets for women" in twin_html
                and s_offers == 200 and "10g Silver Coin" in offers_html
                and s_account == 200 and "/account/preferences" not in account_html
                and s_prefs == 404
                and s_prod == 200 and prod_body.startswith("[")
                and s_pdp == 200
                and "Choose your size" not in pdp_html
                and "sizePicker" not in pdp_html
                and s_twin_api == 200 and twin_api_body.startswith("[") and len(json.loads(twin_api_body)) > 0
                and s_sitemap == 200 and "/collections/twin-tales" in sitemap_xml
                and s_admin in (401, 403)
            )
            if ok:
                break
            if attempt == 11:
                raise RuntimeError(f"Live verification failed: home={s_home} twin={s_twin} offers={s_offers} prod={s_prod} admin={s_admin}")
            time.sleep(10)

        (EVIDENCE / "after.json").write_text(json.dumps({"passed": True, "images": published}, indent=2))
        print("PASS: Deployed Twin Tales, responsive Hero, and Silver Coin Gifts to https://hidiindia.com")
    except Exception:
        rollback(before, changed)
        raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["capture", "compose", "apply"])
    getattr(__import__("__main__"), parser.parse_args().mode)()
