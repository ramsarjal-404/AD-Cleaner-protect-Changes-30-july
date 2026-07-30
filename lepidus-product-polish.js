(() => {
  const main = document.querySelector("main");
  if (main) {
    if (!main.id) main.id = "main-content";
    if (!document.querySelector(".skip-link")) {
      const skip = document.createElement("a");
      skip.className = "skip-link";
      skip.href = `#${main.id}`;
      skip.textContent = "Skip to main content";
      document.body.prepend(skip);
    }
  }

  document.querySelectorAll(".toast").forEach((toast) => {
    if (!toast.hasAttribute("role")) toast.setAttribute("role", "status");
    if (!toast.hasAttribute("aria-live")) toast.setAttribute("aria-live", "polite");
    toast.setAttribute("aria-atomic", "true");
  });

  document.querySelectorAll("[role='switch']").forEach((control) => {
    if (!control.hasAttribute("type") && control.tagName === "BUTTON") {
      control.type = "button";
    }
  });
})();
