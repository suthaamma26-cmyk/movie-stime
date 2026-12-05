async function refreshUser() {
  if (!supabase) return;

  const { data: { user }, error: authError } =
    await supabase.auth.getUser();

  if (authError) {
    console.error("Auth error:", authError);
    toast(authError.message);
    return;
  }

  currentUser = user || null;
  currentProfile = null;

  if (currentUser) {
    const { data, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (error) {
      console.error("Profile error:", error);
      toast("Profile error: " + error.message);
      return;
    }

    currentProfile = data;

    if (currentProfile?.role === "admin") {
      $("account-btn").textContent = "Admin Dashboard";
      $("account-btn").title = "Open admin dashboard";
    } else {
      $("account-btn").textContent = "Sign out";
    }
  } else {
    $("account-btn").textContent = "Sign in";
  }

  await applyFilters();
}
