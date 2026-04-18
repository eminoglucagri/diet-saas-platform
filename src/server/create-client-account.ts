import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { attachSupabaseAuth } from "@/integrations/supabase/attach-auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const inputSchema = z.object({
  client_id: z.string().uuid(),
  email: z.string().email(),
  full_name: z.string().min(1).max(200),
});

function generatePassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*?";
  const all = upper + lower + digits + symbols;
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
  let pwd = pick(upper) + pick(lower) + pick(digits) + pick(symbols);
  for (let i = pwd.length; i < length; i++) pwd += pick(all);
  return pwd
    .split("")
    .sort(() => Math.random() - 0.5)
    .join("");
}

export const createClientAccount = createServerFn({ method: "POST" })
  .middleware([attachSupabaseAuth, requireSupabaseAuth])
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data, context }) => {
    // Verify caller is staff (dietitian or super_admin)
    const { data: roles, error: rolesErr } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if (rolesErr) throw new Error(rolesErr.message);
    const isStaff = roles?.some((r) => r.role === "dietitian" || r.role === "super_admin");
    if (!isStaff) throw new Error("Yetkisiz işlem");

    const password = generatePassword(12);

    // Create auth user
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (createErr || !created.user) {
      throw new Error(createErr?.message || "Kullanıcı oluşturulamadı");
    }

    const newUserId = created.user.id;

    // handle_new_user trigger likely added 'client' role + profile.
    // Ensure 'client' role exists (idempotent).
    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: newUserId, role: "client" }, { onConflict: "user_id,role" });

    // Link client record to the auth user
    const { error: linkErr } = await supabaseAdmin
      .from("clients")
      .update({ user_id: newUserId })
      .eq("id", data.client_id);
    if (linkErr) {
      // rollback auth user to avoid orphan
      await supabaseAdmin.auth.admin.deleteUser(newUserId);
      throw new Error(linkErr.message);
    }

    return { email: data.email, password, user_id: newUserId };
  });
