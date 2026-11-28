import { NextResponse } from "next/server";

import { jsonError } from "@/lib/api";
import { assertSameOrigin, requireUser } from "@/lib/auth";
import { updateCustomerAvatar } from "@/lib/services/auth";
import { AppError } from "@/lib/money";
import { saveUpload } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    await assertSameOrigin(request);
    const user = await requireUser();
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("Choose an image to upload.", 422);

    const { url } = await saveUpload(file, "avatar");
    await updateCustomerAvatar(user.id, url);
    return NextResponse.json({ ok: true, url });
  } catch (error) {
    return jsonError(error);
  }
}
