import type { ProductField } from "@/db/schema";

export function decodeHtml(value: string) {
  return value.replace(/<[^>]*>/g, "").trim();
}

const inputCls =
  "h-12 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20";

type ProductInputFieldsProps = {
  fields: ProductField[];
  values: Record<string, string>;
  onChange: (fieldId: string, value: string) => void;
  /** Prefix for input ids, so several instances on one page don't collide. */
  idPrefix?: string;
};

/**
 * Reusable customer input section (player ID, server, account email, …).
 * Renders every field type from `ProductField`. Values are controlled by the
 * parent, which owns validation and submission.
 */
export function ProductInputFields({ fields, values, onChange, idPrefix = "field" }: ProductInputFieldsProps) {
  return (
    <div className="flex flex-wrap gap-3">
      {fields.map((field) => {
        const id = `${idPrefix}-${field.id}`;
        const value = values[field.id] ?? "";
        const label = decodeHtml(field.label);
        const wide = field.type === "textarea" || field.type === "radio";

        return (
          <div key={field.id} className={`space-y-1 ${wide ? "w-full" : "min-w-[calc(50%-0.375rem)] flex-1"}`}>
            {field.type !== "radio" && (
              <label htmlFor={id} className="block text-xs font-medium text-gray-600">
                {label}
                {field.required && <span className="ml-0.5 text-red-500">*</span>}
              </label>
            )}

            {field.type === "select" ? (
              <select
                id={id}
                value={value}
                onChange={(event) => onChange(field.id, event.target.value)}
                className={`${inputCls} focus:bg-orange-50/50`}
              >
                <option value="">{field.placeholder || `Select ${label}`}</option>
                {(field.options ?? []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : field.type === "radio" ? (
              <fieldset className="space-y-2">
                <legend className="mb-1 block text-xs font-medium text-gray-600">
                  {label}
                  {field.required && <span className="ml-0.5 text-red-500">*</span>}
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(field.options ?? []).map((option) => {
                    const checked = value === option.value;
                    return (
                      <label
                        key={option.value}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border-2 px-3 py-2.5 text-sm transition-colors ${
                          checked
                            ? "border-orange-500 bg-orange-500/5 font-semibold text-gray-900"
                            : "border-gray-200 text-gray-700 hover:border-orange-300"
                        }`}
                      >
                        <input
                          type="radio"
                          name={id}
                          value={option.value}
                          checked={checked}
                          onChange={() => onChange(field.id, option.value)}
                          className="h-4 w-4 accent-orange-500"
                        />
                        {option.label}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : field.type === "textarea" ? (
              <textarea
                id={id}
                value={value}
                placeholder={field.placeholder || label}
                onChange={(event) => onChange(field.id, event.target.value)}
                rows={3}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            ) : (
              <input
                id={id}
                type={field.type}
                inputMode={field.type === "number" ? "numeric" : undefined}
                value={value}
                placeholder={field.placeholder || label}
                onChange={(event) => onChange(field.id, event.target.value)}
                className={`${inputCls} focus:bg-orange-50/50`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
