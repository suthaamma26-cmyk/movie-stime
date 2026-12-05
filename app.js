async function refreshUser() {
  if (!supabase) return;

  try {
    const { data: { user }, error } =
      await supabase.auth.getUser();

    if (error) throw error;

    currentUser = user || null;
    currentProfile = null;

    if (currentUser) {
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", currentUser.id)
        .maybeSingle();

      if (profileError) {
        console.error("Profile error:", profileError);
      } else {
        currentProfile = data;
      }
    }

    $("account-btn").textContent =
      !currentUser ? "Sign in" :
      currentProfile?.role === "admin"
        ? "Admin Dashboard"
        : "Sign out";

    await applyFilters();

  } catch (error) {
    console.error("Refresh error:", error);
    toast(error.message || "Unable to load account.");
  }
}
