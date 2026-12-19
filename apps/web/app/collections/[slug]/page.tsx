import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CollectionBrowser } from "@/components/collection-browser";
import { getProducts } from "@/lib/api";
import { absoluteUrl, safeJsonLd } from "@/lib/site-url";

export const dynamic = "force-dynamic";

const labels: Record<string, { title: string; copy: string }> = {
  all: { title: "Shop All", copy: "Explore the complete HIDI edit in one place." },
  "new-arrivals": { title: "All Products", copy: "Explore the complete HIDI edit in one place." },
  "work-edit": { title: "Chill Vibes", copy: "Considered Indian wear for your working week." },
  everyday: { title: "Daily Dose", copy: "Easy HIDI styles for everyday plans." },
  occasion: { title: "Pretty Little Plans", copy: "HIDI styles for celebrations and special occasions." },
  "casual-wear": {"title": "Casual Kurta Sets for Women", "copy": "Explore casual kurta sets and Indian wear for everyday dressing. Browse printed and embroidered designs, then compare each style’s fabric, garment measurements, included pieces and available sizes. Check whether your chosen outfit includes pants, a dupatta or both."},
  "work-wear": {"title": "Office Wear Kurta Sets for Women", "copy": "Build your working wardrobe with HIDI’s office wear kurta sets. Compare straight and coordinated silhouettes, floral designs and embroidery. Check the fabric, garment measurements, included pieces and available sizes on each product before choosing your work outfit."},
  "occasional-wear": {"title": "Occasion Wear Kurta & Anarkali Sets", "copy": "Explore occasion wear kurta and Anarkali sets for celebrations and festive plans. Discover embroidered designs and outfits with dupattas, with the exact included pieces listed on each product. Compare fabric, garment measurements and available sizes before choosing your outfit."},
  "ananyas-pick": { title: "Ananya’s Closet", copy: "Ananya’s selected styles across the HIDI collections." },
  "twin-tales": { title: "Twin Tales", copy: "Explore HIDI Twin Tales coordinated co-ord sets and twin-style Indian wear. Compare fabrics, garment measurements, prices and available sizes." },
};

const seoTitles: Record<string, string> = {
  "twin-tales": "Twin Tales: Coordinated Kurta & Co-ord Sets",
};

const seoMetadataOverrides: Record<string, { title: string; description: string; keywords: string[] }> = {
  "work-wear": {
    title: "Shop Women's Workwear Ethnic Wear Online | HIDI",
    description:
      "Shop women's work wear kurta sets online at HIDI India. Explore elegant printed and embroidered styles designed for comfortable, stylish everyday and office wear.",
    keywords: [
      "Women's Work Wear Kurtas",
      "Office Wear Kurtas for Women",
      "Work Wear Kurta Sets for Women",
      "Office Wear Kurta Sets",
      "Buy Office Wear Kurtas Online",
    ],
  },
  "casual-wear": {
    title: "Women's Casual Wear Kurta Sets Online | HIDI India",
    description:
      "Shop women's casual wear online at HIDI India. Explore stylish printed kurta sets, floral designs and comfortable ethnic outfits perfect for everyday wear.",
    keywords: [
      "Women's Casual Wear",
      "Casual Wear for Women Online",
      "Women's Casual Kurta Sets",
      "Casual Ethnic Wear for Women",
      "Daily Wear Kurta Sets for Women",
    ],
  },
  "occasional-wear": {
    title: "Women's Ethnic Occasion Wear & Anarkali Sets | HIDI",
    description:
      "Shop women's occasion wear online at HIDI India. Explore elegant embroidered kurta sets, Anarkali outfits and stylish ethnic wear for festive celebrations and special occasions.",
    keywords: [
      "Women's Occasion Wear",
      "Occasion Wear for Women Online",
      "Women's Ethnic Occasion Wear",
      "Occasion Wear Kurta Sets",
      "Party Wear Kurta Sets for Women",
    ],
  },
  "ananyas-pick": {
    title: "Buy Designer kurta sets for women Online | HIDI INDIA",
    description:
      "Explore Designer kurta Sets by HIDI India, featuring elegant women’s ethnic wear, embroidered kurta sets, floral designs and stylish Anarkali outfits for every occasion.",
    keywords: [
      "Designer kurta sets for women",
      "Embroidered kurta sets",
      "Anarkali kurta sets online",
      "Stylish Indian wear for women",
      "Three piece kurta sets for women",
    ],
  },
  "twin-tales": {
    title: "Stylish Women's Co-ord Sets & Kurta Sets | HIDI India",
    description:
      "Explore HIDI India's Twin Tales Collection featuring stylish women's co-ord sets and embroidered kurta sets. Discover elegant ethnic styles for every occasion.",
    keywords: [
      "Women's co-ord sets",
      "Stylish co-ord sets for women",
      "Ethnic co-ord sets for women",
    ],
  },
};

// Keep descriptive search metadata separate from the short storefront heading.
const displayTitles: Record<string, string> = {
  "casual-wear": "Daily Dose",
  "work-wear": "Chill Vibes",
  "occasional-wear": "Pretty Little Plans",
  "twin-tales": "Twin Tales",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const collection = labels[slug];

  if (!collection) {
    return {
      title: "Collection not found",
      robots: { index: false, follow: false },
    };
  }

  const canonical = `/collections/${encodeURIComponent(slug)}`;
  const override = seoMetadataOverrides[slug];
  const metaTitle = override ? override.title : seoTitles[slug] || collection.title;
  const metaDescription = override ? override.description : collection.copy;
  const socialTitle = override ? override.title : `${metaTitle} | HIDI`;
  return {
    title: override ? { absolute: override.title } : metaTitle,
    description: metaDescription,
    ...(override ? { keywords: override.keywords } : {}),
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      title: socialTitle,
      description: metaDescription,
      images: ["/brand/hidi-hero-green-garden-fullbody.webp"],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: metaDescription,
      images: ["/brand/hidi-hero-green-garden-fullbody.webp"],
    },
  };
}


export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const collection = labels[slug];
  if (!collection) notFound();
  const products = await getProducts(slug === "all" || slug === "new-arrivals" ? undefined : slug);
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
      {
        "@type": "ListItem",
        position: 2,
        name: collection.title,
        item: absoluteUrl(`/collections/${encodeURIComponent(slug)}`),
      },
    ],
  };

  return <div className="container collection-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />
    <header className="collection-header"><h1>{displayTitles[slug] || collection.title}</h1></header>
    <CollectionBrowser products={products} />
  </div>;
}
