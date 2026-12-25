// Adds an email to the newsletter list. Resolves to false if it didn't save.
export async function subscribe(email: string): Promise<boolean> {
  try {
    const { supabase } = await import("../integrations/supabase/client");
    const { error } = await supabase.from("newsletter_subscribers").insert({ email });
    if (!error || error.code === "23505") return true; // 23505: already on the list
    console.error("Subscription error:", error);
  } catch (err) {
    console.error("Subscription error:", err);
  }
  return false;
}
