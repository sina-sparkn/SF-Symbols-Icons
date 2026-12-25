(function () {
  try {
    var raw = localStorage.getItem("sf-symbols-preferences");
    var pref = raw ? JSON.parse(raw) : null;
    var theme = pref && pref.state && pref.state.theme;
    var resolved =
      theme === "dark" || theme === "light"
        ? theme
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    document.documentElement.dataset.theme = resolved;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", resolved === "dark" ? "#0B1513" : "#F6F7F9");
    }
  } catch (e) {
    document.documentElement.dataset.theme = "light";
  }
})();
