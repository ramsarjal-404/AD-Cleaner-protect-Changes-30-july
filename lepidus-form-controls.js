(() => {
  const chevron = `
    <svg class="lepidus-select__chevron" viewBox="0 0 12 7" fill="none" aria-hidden="true">
      <path d="M1 1.5 6 5.5 11 1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path>
    </svg>`;

  let openComponent = null;

  function positionPanel(component) {
    if (!component || component.panel.hidden) return;
    const rect = component.trigger.getBoundingClientRect();
    const top = Math.max(8, rect.top);
    const roomBelow = Math.max(140, window.innerHeight - top - 12);
    component.panel.style.left = `${rect.left}px`;
    component.panel.style.top = `${top}px`;
    component.panel.style.width = `${rect.width}px`;
    component.list.style.maxHeight = `${Math.min(320, Math.max(80, roomBelow - 62))}px`;
  }

  function close(component, restoreFocus = false) {
    if (!component) return;
    component.classList.remove("is-open");
    component.trigger.setAttribute("aria-expanded", "false");
    component.panel.hidden = true;
    component.panel.classList.remove("is-portaled");
    component.panel.removeAttribute("style");
    component.list.style.removeProperty("max-height");
    component.append(component.panel);
    if (openComponent === component) openComponent = null;
    if (restoreFocus) component.trigger.focus();
  }

  function selectedText(select) {
    return select.selectedOptions[0]?.textContent?.trim() || "Select";
  }

  function sync(component) {
    const { select, trigger, label, list } = component;
    label.textContent = selectedText(select);
    trigger.disabled = select.disabled;
    trigger.setAttribute("aria-disabled", String(select.disabled));
    list.innerHTML = "";

    Array.from(select.options).forEach((option) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "lepidus-select__option";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(option.selected));
      item.disabled = option.disabled;
      item.textContent = option.textContent;
      item.addEventListener("click", () => {
        if (option.disabled) return;
        select.value = option.value;
        select.dispatchEvent(new Event("input", { bubbles: true }));
        select.dispatchEvent(new Event("change", { bubbles: true }));
        sync(component);
        close(component, true);
      });
      list.append(item);
    });
  }

  function open(component) {
    if (component.select.disabled) return;
    if (openComponent && openComponent !== component) close(openComponent);
    sync(component);
    component.classList.add("is-open");
    component.trigger.setAttribute("aria-expanded", "true");
    component.panel.hidden = false;
    component.panel.classList.add("is-portaled");
    document.body.append(component.panel);
    openComponent = component;
    positionPanel(component);
  }

  function enhance(select) {
    if (!(select instanceof HTMLSelectElement) || select.multiple || select.dataset.lepidusEnhanced) return;
    select.dataset.lepidusEnhanced = "true";
    select.classList.add("lepidus-native-select");

    const component = document.createElement("span");
    component.className = "lepidus-select";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "lepidus-select__trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");

    const label = document.createElement("span");
    label.className = "lepidus-select__label";
    trigger.append(label);
    trigger.insertAdjacentHTML("beforeend", chevron);

    const panel = document.createElement("span");
    panel.className = "lepidus-select__panel";
    panel.hidden = true;

    const header = document.createElement("button");
    header.type = "button";
    header.className = "lepidus-select__header";
    header.innerHTML = `<span class="lepidus-select__label">Select</span>${chevron}`;

    const list = document.createElement("span");
    list.className = "lepidus-select__list";
    list.setAttribute("role", "listbox");

    panel.append(header, list);
    component.append(trigger, panel);
    select.insertAdjacentElement("afterend", component);

    Object.assign(component, { select, trigger, label, panel, list });
    select._lepidusComponent = component;

    trigger.addEventListener("click", () => {
      component.classList.contains("is-open") ? close(component) : open(component);
    });

    trigger.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        open(component);
        const selected = list.querySelector('[aria-selected="true"]:not(:disabled)');
        const firstEnabled = list.querySelector(".lepidus-select__option:not(:disabled)");
        (selected || firstEnabled)?.focus();
      } else if (event.key === "Escape") {
        close(component);
      }
    });

    header.addEventListener("click", () => close(component, true));
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(component, true);
      }
    });

    select.addEventListener("change", () => sync(component));
    sync(component);
  }

  function enhanceWithin(root) {
    if (root instanceof HTMLSelectElement) enhance(root);
    root.querySelectorAll?.("select").forEach(enhance);
  }

  document.addEventListener("click", (event) => {
    if (
      openComponent &&
      !openComponent.contains(event.target) &&
      !openComponent.panel.contains(event.target)
    ) close(openComponent);
  });

  window.addEventListener("resize", () => positionPanel(openComponent));
  window.addEventListener("scroll", () => positionPanel(openComponent), true);

  const observer = new MutationObserver((records) => {
    records.forEach((record) => {
      if (record.type === "childList") {
        record.addedNodes.forEach((node) => {
          if (node instanceof Element) enhanceWithin(node);
        });
        if (record.target instanceof HTMLSelectElement && record.target._lepidusComponent) {
          sync(record.target._lepidusComponent);
        }
      } else if (record.target instanceof HTMLSelectElement) {
        const component = record.target._lepidusComponent;
        if (component) sync(component);
      }
    });
  });

  function start() {
    document.querySelectorAll("select").forEach(enhance);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"]
    });
  }

  document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", start, { once: true })
    : start();
})();
