function openAuth() {
  if (!supabase) {
    alert("Supabase connection missing!");
    return;
  }

  if (currentUser) {
    if (currentProfile?.role === "admin") {
      const dialog = $("admin-dialog");
      if (dialog) dialog.showModal();
      else alert("Admin dialog missing in index.html");
    } else {
      supabase.auth.signOut().then(() => {
        currentUser = null;
        currentProfile = null;
        refreshUser();
      });
    }
    return;
  }

  const dialog = $("auth-dialog");

  if (!dialog) {
    alert("Login dialog missing in index.html");
    return;
  }

  authMode = "signin";
  updateAuthDialog();
  dialog.showModal();
}
