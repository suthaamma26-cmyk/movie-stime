
function openAuth() {
  if (!supabase) {
    alert("Supabase connection missing! Check app.js settings.");
    return;
  }

  const authDialog = $("auth-dialog");
  const adminDialog = $("admin-dialog");

  if (currentUser) {
    if (currentProfile?.role === "admin") {
      if (adminDialog && !adminDialog.open) {
        adminDialog.showModal();
      } else if (!adminDialog) {
        alert("Admin dialog missing in index.html");
      }
    } else {
      if (confirm("Do you want to sign out?")) {
        supabase.auth.signOut()
          .then(async ({ error }) => {
            if (error) {
              alert(error.message);
              return;
            }
            currentUser = null;
            currentProfile = null;
            await refreshUser();
          })
          .catch(error => alert(error.message));
      }
    }
    return;
  }

  if (!authDialog) {
    alert("Login dialog missing in index.html");
    return;
  }

  authMode = "signin";
  updateAuthDialog();

  if (!authDialog.open) {
    authDialog.showModal();
  }
}
