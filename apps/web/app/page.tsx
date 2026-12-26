import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, RefreshCcw, ShieldCheck, Truck } from "lucide-react";
import { EditorialDetailImage } from "@/components/editorial-detail-image";
import { EditorialAdReels } from "@/components/editorial-ad-reels";
import { AmbientHero } from "@/components/editorial-motion";
import { EditorialProductCard } from "@/components/editorial-product-card";
import { EditorialLookbook } from "@/components/editorial-lookbook";
import { HomeCustomerReviews } from "@/components/home-customer-reviews";
import { WhatsAppIcon } from "@/components/whatsapp-icon";
import { getFeaturedProducts, getFeaturedReviews } from "@/lib/api";
import { SHIPPING_COPY, RETURN_COPY, LAUNCH_OFFER_COPY } from "@/lib/shopping-guidance";
import { configuredWhatsAppNumber } from "@/lib/product-sharing";
import styles from "./home.module.css";
export const dynamic = "force-dynamic";
export const metadata: Metadata =  {
  title: "Latest Women Indian Wear Online | HIDI India",
  description:
    "Shop latest women indian wear online at HIDI India. Explore stylish kurta sets for everyday wear, office wear and special occasions.",
  keywords: [
    "Affordable women's ethnic wear online",
    "Online shopping for women's dresses",
    "Trending kurti sets for women",
    "Women's cord sets online",
    "Latest kurti sets for women online",
  ],
  alternates: { canonical: "/" },
};
const edits = [
  { eyebrow: "WORK WEAR", title: "Quiet confidence.", href: "/collections/work-wear", image: "/products/ira-beige-office-kurta-set/01-main.png", detail: "/products/ira-beige-office-kurta-set/03-detail.png" },
  { eyebrow: "CASUAL WEAR", title: "Ease, beautifully considered.", href: "/collections/casual-wear", image: "/products/myra-peach-comfort-kurta-set/01-main.png", detail: "/products/myra-peach-comfort-kurta-set/03-detail.png" },
  { eyebrow: "OCCASIONAL WEAR", title: "Presence, without excess.", href: "/collections/occasional-wear", image: "/products/kiara-wine-festive-kurta-set/01-main.png", detail: "/products/kiara-wine-festive-kurta-set/03-detail.png" },
  { eyebrow: "ANANYA’S PICK", title: "Ananya’s selected styles.", href: "/collections/ananyas-pick", image: "/products/anika-ivory-embroidered-set/01-main.png", detail: "/products/anika-ivory-embroidered-set/03-detail.png" },
] as const;
const privileges = [
  { title: "The ₹1 HIDI Privilege", copy: "Planned launch privilege: ₹3,999+ and one selected style for ₹1.", href: "/offers#rupee", cta: "Read eligibility details" },
  { title: "A Little Silver", copy: "A 2 g silver launch keepsake is planned. Qualifying orders and allocation are awaiting confirmation.", href: "/offers#silver", cta: "Read launch details" },
  { title: "HIDI Rewards", copy: "Earn HIDI rewards when you shop and use them toward a future order.", href: "/account", cta: "View rewards" },
] as const;
const services = [
  { icon: Truck, title: "Free delivery above ₹3,000", copy: SHIPPING_COPY, href: "/shipping" },
  { icon: RefreshCcw, title: "Returns & exchanges", copy: RETURN_COPY, href: "/returns" },
  { icon: ShieldCheck, title: "Secure checkout", copy: "Read our payment guidance.", href: "/contact#payments" },
] as const;
export default async function Home() {
  const [featured, featuredReviews] = await Promise.all([
    getFeaturedProducts(6),
    getFeaturedReviews(8).catch(() => ({
      averageRating: 0,
      reviewCount: 0,
      verifiedReviewCount: 0,
      reviews: [],
    })),
  ]);
  const whatsapp = configuredWhatsAppNumber();
  const validWhatsapp = Boolean(whatsapp);
  const whatsappHref = validWhatsapp ? "https://wa.me/" + whatsapp + "?text=" + encodeURIComponent("Hi HIDI, I would like help choosing a style.") : "/contact";
  return <div className={styles.home} data-hidi-editorial="v2">
    <section className={styles.hero} aria-labelledby="hidi-hero-title" data-section="hero">
      <AmbientHero videoSrc={process.env.HIDI_HERO_VIDEO_URL} />
      <div className={styles.heroShade} aria-hidden="true" />
      <div className={styles.heroContent}><p className={styles.heroEyebrow}>HIDI / NEW SEASON</p><h1 id="hidi-hero-title">Wear the feeling.</h1><p className={styles.heroIntro}>A quieter kind of statement.</p><Link href="/collections/all" className={styles.heroCta}>Discover the collection<ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" /></Link></div>
    </section>
    <EditorialAdReels />
    <section className={styles.editSection} aria-labelledby="hidi-edits-title" data-neutral-surface data-section="edits">
      <header className={styles.sectionHeader + " container"}><div><p className={styles.eyebrow}>SHOP BY EDIT</p><h2 id="hidi-edits-title">For every side of you.</h2></div><span className={styles.sectionNote}>Daily Dose. Chill Vibes. Pretty Little Plans. Ananya’s Closet.</span></header>
      <div className={styles.edits + " container"} aria-label="Shop HIDI edits">{edits.map((edit, index) => <Link className={styles.editCard} href={edit.href} key={edit.href}>
        <Image src={edit.image} alt="" fill sizes={index === 0 ? "(max-width: 760px) calc(100vw - 36px), (max-width: 1504px) calc(60vw - 50.4px), 852px" : "(max-width: 760px) calc(50vw - 24px), (max-width: 1504px) calc(40vw - 33.6px), 568px"} className={styles.editPrimary} />
        <EditorialDetailImage key={edit.detail} src={edit.detail} sizes={index === 0 ? "(max-width: 760px) calc(100vw - 36px), (max-width: 1504px) calc(60vw - 50.4px), 852px" : "(max-width: 760px) calc(50vw - 24px), (max-width: 1504px) calc(40vw - 33.6px), 568px"} className={styles.editDetail} /><span className={styles.editShade} aria-hidden="true" />
        <span className={styles.editCopy}><small>{edit.eyebrow}</small><strong>{edit.title}</strong><span>Discover<ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" /></span></span>
      </Link>)}</div>
    </section>
    <section className={styles.featured + " container"} aria-labelledby="hidi-featured-title" data-neutral-surface data-section="featured">
      <header className={styles.sectionHeader}><div><p className={styles.eyebrow}>THE HIDI EDIT</p><h2 id="hidi-featured-title">Pieces to live in now.</h2></div><Link href="/collections/all" className={styles.textLink}>Shop all<ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" /></Link></header>
      {featured.length ? <div className={styles.productGrid}>{featured.map(product => <EditorialProductCard key={product.slug} product={product} />)}</div> : <p className={styles.empty}>Our latest edit is being prepared. <Link href="/collections/all">Explore the collection</Link>.</p>}
    </section>
    <section className={styles.privileges} aria-labelledby="hidi-privileges-title" data-neutral-surface data-section="privileges"><div className="container"><details className={styles.privilegeDetails}>
      <summary><span><span className={styles.eyebrow}>HIDI PRIVILEGES</span><span id="hidi-privileges-title" className={styles.privilegeTitle}>A little more, just for you.</span></span><span className={styles.privilegeSummary}>Discover your privileges <span aria-hidden="true">+</span></span></summary>
      <div className={styles.privilegeGrid}>{privileges.map(privilege => <div className={styles.privilegeCard} key={privilege.title}><h3>{privilege.title}</h3><p>{privilege.copy}</p><Link href={privilege.href}>{privilege.cta}<ArrowRight size={14} aria-hidden="true" /></Link></div>)}</div>
      <p className={styles.privilegesFinePrint}>Preview information: promotional eligibility is not yet available at checkout. {LAUNCH_OFFER_COPY}</p>
    </details></div></section>
    <section className={styles.craft + " container"} aria-labelledby="hidi-craft-title" data-neutral-surface data-section="craft">
      <div className={styles.craftImage}><Image src="/products/anika-ivory-embroidered-set/03-detail.png" alt="Ivory embroidered styling from the HIDI editorial archive" fill sizes="(max-width: 760px) 100vw, 50vw" /></div>
      <div className={styles.craftCopy}><p className={styles.eyebrow}>THE DETAILS MATTER</p><h2 id="hidi-craft-title">Beautiful to look at.<br />Considered to wear.</h2><p className={styles.craftIntro}>Look a little closer. Discover the details that make a piece feel like you.</p>
        <div className={styles.pillars}><div><h3>Fabric &amp; feel</h3><p>Explore the fabric and care information on each piece.</p></div><div><h3>Find your fit</h3><p>Use the size guide and available garment measurements to choose with confidence.</p></div><div><h3>A considered edit</h3><p>A curated wardrobe for workdays, slow days and occasions.</p></div></div>
        <Link href="/about" className={styles.textLink}>The HIDI point of view<ArrowRight size={14} aria-hidden="true" /></Link>
      </div>
    </section>
    <EditorialLookbook />
    <HomeCustomerReviews data={featuredReviews} />
    <section className={styles.serviceStrip} aria-label="HIDI shopping services" data-neutral-surface data-section="services"><div className={styles.serviceGrid + " container"}>
      {services.map(({ icon: Icon, title, copy, href }) => <Link href={href} className={styles.serviceItem} key={title}><Icon size={18} strokeWidth={1.45} aria-hidden="true" /><div><strong>{title}</strong><span>{copy}</span></div></Link>)}
      <Link href={whatsappHref} className={styles.serviceItem + " " + styles.serviceLink} target={validWhatsapp ? "_blank" : undefined} rel={validWhatsapp ? "noreferrer" : undefined}><WhatsAppIcon size={18} className={styles.serviceWhatsappIcon} /><div><strong>{validWhatsapp ? "Human shopping help" : "Order & product help"}</strong><span>{validWhatsapp ? "Fit and product support on WhatsApp." : "Orders, size information and aftercare."}</span></div></Link>
    </div></section>
    <section aria-label="Explore HIDI" data-hidi-home-discovery style={{padding:"48px 24px",maxWidth:1080,margin:"auto",textAlign:"center"}}>
      <h2>HIDI Kurta Sets for Women</h2>
      <p style={{maxWidth:"65ch",margin:"16px auto",lineHeight:1.7}}>Explore HIDI kurta sets for everyday dressing, work and celebrations. Browse printed and embroidered styles, then compare each outfit’s fabric, included pieces and available sizes.</p>
      <nav aria-label="Shop HIDI collections" style={{display:"flex",flexWrap:"wrap",justifyContent:"center",gap:"12px 24px"}}>
        <Link href="/collections/all">Shop HIDI kurta sets</Link><Link href="/collections/work-wear">Work wear</Link><Link href="/collections/casual-wear">Casual wear</Link><Link href="/collections/occasional-wear">Occasion wear</Link>
      </nav>
      <p><Link href="/guides">Kurta set buying guides</Link> · <Link href="/about">Meet HIDI India</Link></p>
    </section>
  </div>;
}
