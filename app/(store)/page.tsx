import { BannerCarousel } from "@/components/store/banner-carousel";
import { CategoryShowcase } from "@/components/store/category-showcase";
import { getStorefront } from "@/lib/services/catalog";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ banners, categories, heroProducts }, settings] = await Promise.all([
    getStorefront(),
    getSettings(),
  ]);
  const firstCategory = categories.find((category) => category.items.length > 0);

  return (
    <>
      <section
        className="bg-cover bg-center bg-repeat-y pb-3 pt-2 md:pb-6"
        style={{ backgroundImage: "url('/swiper_bg.svg')" }}
        aria-label="Promotions"
      >
        <div className="mx-auto max-w-6xl px-3">
          <BannerCarousel
            storeName={settings.storeName}
            catalogueHref={firstCategory ? `#category-${firstCategory.slug}` : "#catalogue"}
            products={heroProducts.map((product) => ({
              id: product.id,
              name: product.name,
              image: product.image,
              href: product.href,
            }))}
            banners={banners.map((banner) => ({
              id: banner.id,
              title: banner.title,
              description: banner.description,
              image: banner.image,
              link: banner.link,
            }))}
          />
        </div>
      </section>

      <CategoryShowcase categories={categories} />
    </>
  );
}
