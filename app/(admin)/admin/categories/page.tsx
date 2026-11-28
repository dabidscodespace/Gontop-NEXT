import Link from "next/link";
import { redirect } from "next/navigation";
import { LayoutGrid, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";

import { PopularOrderList } from "@/components/admin/popular-order-list";
import { ActionForm } from "@/components/action-form";
import { CategoryProductPicker } from "@/components/admin/category-product-picker";
import { NoAccess } from "@/components/admin/no-access";
import {
  btnOnDark,
  btnSecondary,
  Card,
  EmptyState,
  Field,
  inputCls,
  PageIdentity,
} from "@/components/admin/ui";
import { ImageField } from "@/components/image-field";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  listCategoriesAdmin,
  listProductOptions,
} from "@/lib/services/admin-catalog";
import { cn } from "@/lib/utils";
import { deleteCategoryAction, saveCategoryAction } from "../actions";

export const dynamic = "force-dynamic";

type Categories = Awaited<ReturnType<typeof listCategoriesAdmin>>;
type Category = Categories[number];
type Products = Awaited<ReturnType<typeof listProductOptions>>;

type Query = {
  tab?: string;
  edit?: string;
};

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const { admin } = await getSession();
  if (!admin) redirect("/admin/login");
  if (!hasPermission(admin, "categories.manage")) return <NoAccess />;

  const [query, categories, products] = await Promise.all([
    searchParams,
    listCategoriesAdmin(),
    listProductOptions(),
  ]);

  const tab = query.tab === "popular" ? "popular" : "categories";
  const editing = query.edit
    ? (categories.find((category) => category.id === Number(query.edit)) ??
      null)
    : null;
  const popularCategories = categories
    .filter((category) => category.showInPopular)
    .sort((a, b) => a.popularSortOrder - b.popularSortOrder || a.id - b.id);

  return (
    <div className="space-y-5">
      <PageIdentity
        eyebrow="Storefront taxonomy"
        title="Categories"
        description="Organise the catalogue into homepage sections, and choose which categories appear as Popular Games cards."
        icon={LayoutGrid}
        tone="amber"
        signal={`${categories.length} categories · ${popularCategories.length} in Popular Games`}
        actions={
          tab === "categories" ? (
            <Link href="/admin/categories" className={btnOnDark}>
              <Plus className="h-4 w-4" /> New category
            </Link>
          ) : undefined
        }
      />

      <PrimaryTabs
        active={tab}
        categoryCount={categories.length}
        popularCount={popularCategories.length}
      />

      {tab === "categories" && (
        <ProductCategories
          categories={categories}
          products={products}
          editing={editing}
        />
      )}
      {tab === "popular" && <PopularOrder categories={popularCategories} />}
    </div>
  );
}

function PrimaryTabs({
  active,
  categoryCount,
  popularCount,
}: {
  active: string;
  categoryCount: number;
  popularCount: number;
}) {
  return (
    <nav
      aria-label="Storefront category type"
      className="sticky top-[72px] z-20 flex gap-1 overflow-x-auto rounded-2xl border border-gray-200 bg-white/95 p-1.5 shadow-sm backdrop-blur"
    >
      <TabLink
        href="/admin/categories"
        active={active === "categories"}
        icon={LayoutGrid}
        label="Categories"
        count={categoryCount}
      />
      <TabLink
        href="/admin/categories?tab=popular"
        active={active === "popular"}
        icon={Sparkles}
        label="Popular Games"
        count={popularCount}
      />
    </nav>
  );
}

function TabLink({
  href,
  active,
  icon: Icon,
  label,
  count,
}: {
  href: string;
  active: boolean;
  icon: typeof LayoutGrid;
  label: string;
  count?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-extrabold transition",
        active
          ? "bg-gray-950 text-white shadow-sm"
          : "text-gray-600 hover:bg-gray-50 hover:text-gray-950",
      )}
    >
      <Icon className={cn("h-4 w-4", active && "text-accent-orange")} /> {label}
      {count !== undefined && (
        <span
          className={cn(
            "rounded-full px-1.5 py-0.5 text-[10px] font-black",
            active ? "bg-white/15 text-white" : "bg-gray-100 text-gray-500",
          )}
        >
          {count}
        </span>
      )}
    </Link>
  );
}

function ProductCategories({
  categories,
  products,
  editing,
}: {
  categories: Categories;
  products: Products;
  editing: Category | null;
}) {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(300px,0.72fr)_minmax(0,1.28fr)]">
      <CategoryList
        title="Categories"
        icon={LayoutGrid}
        categories={categories}
        editingId={editing?.id}
        editHref={(id) => `/admin/categories?edit=${id}`}
        emptyTitle="No categories"
        newHref={editing ? "/admin/categories" : undefined}
      />

      <Card
        title={editing ? `Manage ${editing.name}` : "Create category"}
        description={
          editing
            ? "Update category details, membership and storefront product order."
            : "Define the category, then choose products from the searchable catalogue."
        }
        icon={editing ? Pencil : Plus}
      >
        <ActionForm
          key={editing?.id ?? "new"}
          action={saveCategoryAction}
          submitLabel={editing ? "Save category" : "Create category"}
          className="space-y-6"
        >
          {editing && <input type="hidden" name="id" value={editing.id} />}

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name">
              <input
                name="name"
                defaultValue={editing?.name ?? ""}
                required
                className={inputCls}
              />
            </Field>
            <div className="md:col-span-2">
              <ImageField
                label="Category image"
                name="image"
                defaultValue={editing?.image ?? ""}
              />
            </div>
            <div className="md:col-span-2">
              <Field
                label="Subtitle"
                hint="Shown under the section title on the storefront. Leave empty for none."
              >
                <input
                  name="subtitle"
                  maxLength={120}
                  defaultValue={editing?.subtitle ?? ""}
                  placeholder="e.g. Instant delivery, best prices"
                  className={inputCls}
                />
              </Field>
            </div>
          </div>

          <CategoryProductPicker
            products={products}
            initialSelectedIds={editing?.productIds ?? []}
          />

          <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
            <CategoryFooterFields editing={editing} />
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}

function PopularOrder({ categories }: { categories: Categories }) {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
      <Card
        padded={false}
        title="Popular Games cards"
        icon={Sparkles}
        description="Each card uses its category's image and name. Clicking one opens that category's products."
      >
        {categories.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No Popular Games cards"
            description="Edit a category and tick Show in Popular Games to add it here."
          />
        ) : (
          <PopularOrderList
            items={categories.map((category) => ({
              id: category.id,
              name: category.name,
              image: category.image,
              productCount: category.productIds.length,
              isActive: category.isActive,
              status: !category.isActive
                ? "Hidden"
                : category.productIds.length === 0
                  ? "No products"
                  : "Live",
            }))}
          />
        )}
      </Card>

      <Card title="How the cards behave" icon={Sparkles}>
        <ul className="space-y-3 text-sm text-gray-600">
          <li>
            Turning a category off in Popular Games removes only its card. The
            category and its products stay as they are.
          </li>
          <li>
            Only products that are published, available and buyable show inside
            the modal. Products open their own pages.
          </li>
          <li>
            A card is hidden from the storefront while its category has no
            buyable products or the category is hidden.
          </li>
        </ul>
        <Link href="/admin/categories" className={cn(btnSecondary, "mt-5")}>
          Manage categories
        </Link>
      </Card>
    </div>
  );
}

function CategoryList({
  title,
  icon,
  categories,
  editingId,
  editHref,
  emptyTitle,
  newHref,
}: {
  title: string;
  icon: typeof LayoutGrid;
  categories: Categories;
  editingId?: number;
  editHref: (id: number) => string;
  emptyTitle: string;
  newHref?: string;
}) {
  return (
    <Card
      padded={false}
      title={title}
      icon={icon}
      actions={
        newHref ? (
          <Link href={newHref} className={btnSecondary}>
            <Plus className="h-4 w-4" /> New
          </Link>
        ) : undefined
      }
    >
      {categories.length === 0 ? (
        <EmptyState
          icon={icon}
          title={emptyTitle}
          description="Use the form to create it."
        />
      ) : (
        <ul className="divide-y divide-gray-100">
          {categories.map((category) => (
            <li
              key={category.id}
              className={cn(
                "flex flex-col gap-3 p-4 transition sm:flex-row sm:items-center",
                editingId === category.id
                  ? "bg-orange-50/60"
                  : "hover:bg-gray-50/70",
              )}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-100">
                  {category.image ? (
                    <img
                      src={category.image}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <LayoutGrid className="h-4 w-4 text-gray-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-gray-950">
                    {category.name}
                  </p>
                  <p className="truncate text-[11px] text-gray-400">
                    {category.productIds.length} product
                    {category.productIds.length === 1 ? "" : "s"} · order{" "}
                    {category.sortOrder}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <div className="flex flex-wrap justify-end gap-1">
                  <CategoryStatus category={category} />
                  {category.showInPopular && (
                    <span className="rounded-full bg-violet-50 px-2 py-1 text-[10px] font-bold text-violet-700">
                      Popular
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-0.5">
                  <Link
                    href={editHref(category.id)}
                    aria-label={`Edit ${category.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition hover:bg-white hover:text-accent-orange"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Link>
                  <ActionForm
                    action={deleteCategoryAction}
                    submitLabel="Delete"
                    confirm={`Delete ${category.name}? Assigned products are not deleted.`}
                    hideButton
                  >
                    <input type="hidden" name="id" value={category.id} />
                    <button
                      type="submit"
                      aria-label={`Delete ${category.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </ActionForm>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function CategoryStatus({ category }: { category: Category }) {
  if (!category.isActive)
    return (
      <span className="rounded-full bg-gray-100 px-2 py-1 text-[10px] font-bold text-gray-500">
        Hidden
      </span>
    );
  if (!category.showOnHome)
    return (
      <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">
        Off homepage
      </span>
    );
  return (
    <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">
      Live
    </span>
  );
}

function CategoryFooterFields({
  editing,
}: {
  editing: Category | null | undefined;
}) {
  return (
    <>
      <div className="grid gap-4">
        <Field label="Display order" hint="Position among homepage sections.">
          <input
            name="sortOrder"
            type="number"
            defaultValue={String(editing?.sortOrder ?? 0)}
            className={inputCls}
          />
        </Field>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-800">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={editing ? editing.isActive : true}
            className="h-4 w-4 accent-orange-500"
          />{" "}
          Active
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-800">
          <input
            type="checkbox"
            name="showOnHome"
            defaultChecked={editing ? editing.showOnHome : true}
            className="h-4 w-4 accent-orange-500"
          />{" "}
          Show as homepage section
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-800">
          <input
            type="checkbox"
            name="showInPopular"
            defaultChecked={editing?.showInPopular ?? false}
            className="h-4 w-4 accent-orange-500"
          />{" "}
          Show in Popular Games
        </label>
      </div>
    </>
  );
}
