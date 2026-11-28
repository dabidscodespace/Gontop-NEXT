import Link from "next/link";
import { redirect } from "next/navigation";
import { KeyRound, Link2, Pencil, Plus, Trash2 } from "lucide-react";

import { ActionForm } from "@/components/action-form";
import { FieldsEditor } from "@/components/admin/fields-editor";
import {
  btnOnDark,
  Card,
  EmptyState,
  Field,
  inputCls,
  PageIdentity,
  StatCard,
  textareaCls,
} from "@/components/admin/ui";
import { NoAccess } from "@/components/admin/no-access";
import { TopupProductPicker, type TopupPickerProduct } from "@/components/admin/topup-product-picker";
import type { ProductField } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { listProductsForTopupPicker, listTopupMethodsAdmin } from "@/lib/services/admin-catalog";
import {
  deleteTopupMethodAction,
  saveTopupMethodAction,
  setTopupMethodProductsAction,
} from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminProductIdFieldsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const { admin } = await getSession();
  if (!admin) redirect("/admin/login");
  if (!hasPermission(admin, "products.manage")) return <NoAccess />;

  const [{ edit }, methods, products] = await Promise.all([
    searchParams,
    listTopupMethodsAdmin(),
    listProductsForTopupPicker(),
  ]);
  const editing = edit ? methods.find((method) => method.id === Number(edit)) ?? null : null;
  const active = methods.filter((method) => method.isActive).length;
  const usingProducts = products.filter((product) => product.topupMethodId !== null).length;
  const methodNames = new Map(methods.map((method) => [method.id, method.name]));

  const pickerProducts: TopupPickerProduct[] = products.map((product) => ({
    id: product.id,
    name: product.name,
    gameName: product.gameName,
    otherMethod:
      product.topupMethodId !== null && product.topupMethodId !== editing?.id
        ? methodNames.get(product.topupMethodId) ?? null
        : null,
  }));
  const selectedProductIds = editing
    ? products.filter((product) => product.topupMethodId === editing.id).map((product) => product.id)
    : [];

  return (
    <div className="space-y-5">
      <PageIdentity
        eyebrow="Customer identifiers"
        title="Product ID fields"
        description="Define the identifiers customers enter at checkout, such as UID, Server or Login ID. Create a set once, then attach it to the products that need it."
        icon={KeyRound}
        tone="cyan"
        signal={`${active} active set${active === 1 ? "" : "s"}`}
        actions={
          editing ? (
            <Link href="/admin/topup-methods" className={btnOnDark}>
              <Plus className="h-4 w-4" /> New set
            </Link>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        <StatCard label="Field sets" value={methods.length.toLocaleString()} hint="Saved identifier sets" icon={KeyRound} tone="blue" />
        <StatCard label="Active" value={active.toLocaleString()} hint="Available to attach" icon={Link2} tone="emerald" />
        <StatCard label="Products using a set" value={usingProducts.toLocaleString()} hint="Default set on a product" icon={Pencil} tone="orange" />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card title="Field sets" icon={KeyRound}>
          {methods.length === 0 ? (
            <EmptyState icon={KeyRound} title="No field sets yet" description="Create a set, then attach it to the products that ask for a UID, server or login." />
          ) : (
            <ul className="divide-y divide-gray-100">
              {methods.map((method) => {
                const isEditing = editing?.id === method.id;
                return (
                  <li key={method.id} className={`flex items-center gap-3 py-3 ${isEditing ? "bg-orange-50/60 px-3 -mx-3 rounded-xl" : ""}`}>
                    <Link href={`/admin/topup-methods?edit=${method.id}`} className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-gray-900">{method.name}</span>
                      <span className="block truncate text-xs text-gray-500">
                        {(method.fields as ProductField[]).length} field{(method.fields as ProductField[]).length === 1 ? "" : "s"} · {method.productCount} product{method.productCount === 1 ? "" : "s"}
                        {!method.isActive && " · inactive"}
                      </span>
                    </Link>
                    <ActionForm action={deleteTopupMethodAction} submitLabel="Delete" hideButton>
                      <input type="hidden" name="id" value={method.id} />
                      <button
                        type="submit"
                        aria-label={`Delete ${method.name}`}
                        className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </ActionForm>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-5">
          <Card title={editing ? `Edit ${editing.name}` : "New field set"} icon={editing ? Pencil : Plus}>
            <ActionForm action={saveTopupMethodAction} submitLabel={editing ? "Save set" : "Create set"}>
              {editing && (
                <>
                  <input type="hidden" name="id" value={editing.id} />
                  <input type="hidden" name="key" value={editing.key} />
                </>
              )}
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
                <Field label="Name">
                  <input name="name" required maxLength={80} defaultValue={editing?.name ?? ""} placeholder="Player ID" className={inputCls} />
                </Field>
                <Field label="Sort order">
                  <input type="number" name="sortOrder" defaultValue={editing?.sortOrder ?? 0} className={inputCls} />
                </Field>
              </div>
              <Field label="Description" hint="Shown to admins only.">
                <textarea name="description" rows={2} maxLength={500} defaultValue={editing?.description ?? ""} className={textareaCls} />
              </Field>
              <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
                <input type="checkbox" name="isActive" defaultChecked={editing?.isActive ?? true} className="h-4 w-4 accent-orange-500" />
                Active
              </label>
              <div>
                <p className="mb-2 text-xs font-black uppercase tracking-wide text-gray-500">Customer fields</p>
                <FieldsEditor key={editing?.id ?? "new"} initial={(editing?.fields ?? []) as ProductField[]} />
              </div>
            </ActionForm>
          </Card>

          {editing ? (
            <Card title="Products using this set" icon={Link2}>
              <p className="mb-4 text-xs text-gray-500">
                Products checked here use this set by default. Packages with their own top-up method keep it.
              </p>
              <TopupProductPicker
                key={editing.id}
                methodId={editing.id}
                products={pickerProducts}
                initialSelected={selectedProductIds}
                action={setTopupMethodProductsAction}
              />
            </Card>
          ) : (
            <Card title="Products using a set" icon={Link2}>
              <p className="text-sm text-gray-500">Choose a field set on the left to pick the products that use it.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
