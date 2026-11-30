import Link from "next/link";
import { redirect } from "next/navigation";
import { Eye, EyeOff, Megaphone, Pencil, Plus, Trash2 } from "lucide-react";

import { ActionForm } from "@/components/action-form";
import { AnnouncementForm } from "@/components/admin/announcement-form";
import {
  btnOnDark,
  Card,
  EmptyState,
  PageIdentity,
  StatCard,
} from "@/components/admin/ui";
import { NoAccess } from "@/components/admin/no-access";
import { ANNOUNCEMENT_TARGETS, type Announcement } from "@/lib/announcements";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getAnnouncements } from "@/lib/services/announcements";
import { listProductsForTopupPicker } from "@/lib/services/admin-catalog";
import {
  deleteAnnouncementAction,
  saveAnnouncementAction,
  toggleAnnouncementAction,
} from "../actions";

export const dynamic = "force-dynamic";

function placementText(item: Announcement, productNames: Map<number, { name: string }>) {
  if (item.target !== "selected_products") return ANNOUNCEMENT_TARGETS[item.target];
  const names = item.productIds.map((id) => productNames.get(id)?.name ?? `#${id}`);
  const shown = names.slice(0, 3).join(", ");
  const more = names.length > 3 ? ` +${names.length - 3} more` : "";
  return names.length ? `${shown}${more}` : "No products selected";
}

export default async function AdminAnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const { admin } = await getSession();
  if (!admin) redirect("/admin/login");
  if (!hasPermission(admin, "announcements.manage")) return <NoAccess />;

  const [{ edit }, items, products] = await Promise.all([
    searchParams,
    getAnnouncements(),
    listProductsForTopupPicker(),
  ]);
  const editing = edit ? items.find((item) => item.id === edit) ?? null : null;
  const live = items.filter((item) => item.enabled).length;
  const hidden = items.length - live;
  const productNames = new Map(products.map((product) => [product.id, product]));

  return (
    <div className="space-y-5">
      <PageIdentity
        eyebrow="Storefront pop-ups"
        title="Announcements"
        description="Pop-ups shown after the page loads. Each one has its own text and button, and can appear on the homepage or on chosen product pages."
        icon={Megaphone}
        tone="amber"
        signal={`${live} live announcement${live === 1 ? "" : "s"}`}
        actions={
          editing ? (
            <Link href="/admin/announcements" className={btnOnDark}>
              <Plus className="h-4 w-4" /> New announcement
            </Link>
          ) : null
        }
      />

      <div className="grid grid-cols-3 gap-3">
        <StatCard label="All announcements" value={items.length.toLocaleString()} hint="Saved pop-ups" icon={Megaphone} tone="blue" />
        <StatCard label="Live" value={live.toLocaleString()} hint="Shown to customers" icon={Eye} tone="emerald" />
        <StatCard label="Hidden" value={hidden.toLocaleString()} hint="Saved but not shown" icon={EyeOff} tone="slate" />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.75fr)]">
        <Card
          title="Announcements"
          icon={Megaphone}
          description="Select an announcement to edit it. Live ones open for customers on their next page load."
          padded={false}
        >
          <ul className="divide-y divide-gray-100">
            {items.map((item) => (
              <li
                key={item.id}
                className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 ${editing?.id === item.id ? "bg-orange-50/50" : ""}`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-extrabold text-gray-900">
                      {item.name || item.title || "Untitled announcement"}
                    </p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                        item.enabled ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {item.enabled ? "Live" : "Hidden"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500">{placementText(item, productNames)}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/admin/announcements?edit=${item.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-[11px] font-extrabold text-gray-600 shadow-sm transition hover:border-gray-900 hover:bg-gray-900 hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Link>
                  <ActionForm action={toggleAnnouncementAction} submitLabel="" hideButton>
                    <input type="hidden" name="id" value={item.id} />
                    <button
                      type="submit"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-extrabold text-gray-600 transition hover:bg-gray-100"
                    >
                      {item.enabled ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {item.enabled ? "Hide" : "Show"}
                    </button>
                  </ActionForm>
                  <ActionForm
                    action={deleteAnnouncementAction}
                    submitLabel="Delete"
                    confirm={`Delete “${item.name || item.title || "this announcement"}”?`}
                    hideButton
                  >
                    <input type="hidden" name="id" value={item.id} />
                    <button
                      type="submit"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-extrabold text-red-500 transition hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </ActionForm>
                </div>
              </li>
            ))}
          </ul>
          {items.length === 0 && (
            <EmptyState
              icon={Megaphone}
              title="No announcements yet"
              description="Create one to show a pop-up on the homepage or on product pages."
            />
          )}
        </Card>

        <Card
          title={editing ? "Edit announcement" : "New announcement"}
          icon={editing ? Pencil : Plus}
          description="Each announcement has its own text, button, and placement."
        >
          <AnnouncementForm
            key={editing?.id ?? "new"}
            action={saveAnnouncementAction}
            announcement={editing}
            products={products.map((product) => ({
              id: product.id,
              name: product.name,
              gameName: product.gameName ?? "",
            }))}
          />
        </Card>
      </div>
    </div>
  );
}
