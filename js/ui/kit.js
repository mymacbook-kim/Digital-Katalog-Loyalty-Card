// Pustaka Komponen UI Bersama (tampilan baru) — semua teks lewat textContent, tanpa innerHTML data pengguna
import { el, clearNode } from "../utils.js";
import { createIcon } from "../icons.js";

export function badge(text, { variant = "", icon = null } = {}) {
  return el("span", { className: `badge ${variant ? "badge-" + variant : ""}`.trim(), icon, iconSize: 16, textContent: text });
}

export function banner(text, { variant = "", icon = "info" } = {}) {
  return el("div", { className: `banner ${variant ? "banner-" + variant : ""}`.trim(), role: "status" }, [
    createIcon(icon, 18),
    el("span", { textContent: text })
  ]);
}

export function emptyState({ icon = "sparkles", title, text = "" }) {
  return el("div", { className: "empty" }, [
    el("div", { className: "empty-icon" }, [createIcon(icon, 24)]),
    el("div", { className: "h3", textContent: title }),
    text ? el("p", { className: "lead", textContent: text }) : null
  ]);
}

export function skeletonList(count = 3, height = 64) {
  const wrap = el("div", { className: "stack-sm" });
  for (let i = 0; i < count; i++) {
    wrap.appendChild(el("div", { className: "skeleton", style: { height: `${height}px` } }));
  }
  return wrap;
}

export function sectionHead(title, subtitle = "", endNode = null) {
  return el("div", { className: "section-head" }, [
    el("div", {}, [
      el("h2", { className: "h2", textContent: title }),
      subtitle ? el("p", { className: "lead", textContent: subtitle }) : null
    ]),
    endNode
  ]);
}

export function initials(name) {
  const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = parts[0][0] || "?";
  const second = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + second).toUpperCase();
}

export function firstName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return parts[0] || "";
}

// Baris dengan saklar (Suara, dll.). onChange menerima nilai boolean baru.
export function switchRow({ title, sub = "", icon = null, checked = false, onChange, id = null }) {
  const input = el("input", { type: "checkbox", role: "switch", checked, id });
  input.checked = Boolean(checked);
  input.addEventListener("change", () => {
    if (typeof onChange === "function") onChange(input.checked, input);
  });
  const lead = icon ? el("div", { className: "item-icon is-muted" }, [createIcon(icon, 18)]) : null;
  return {
    input,
    node: el("label", { className: "item", style: { cursor: "pointer" } }, [
      lead,
      el("div", { className: "item-main" }, [
        el("div", { className: "item-title", textContent: title }),
        sub ? el("div", { className: "item-sub", textContent: sub }) : null
      ]),
      el("span", { className: "switch" }, [input, el("span", { className: "switch-track" })])
    ])
  };
}

// Kontrol segmen. options: [{id,label}], onSelect(id)
export function segmented({ options, value, onSelect, label = "" }) {
  const buttons = new Map();
  const wrap = el("div", { className: "segmented", role: "group", "aria-label": label });
  options.forEach((opt) => {
    const btn = el("button", {
      type: "button",
      className: `seg-btn ${opt.id === value ? "active" : ""}`,
      "aria-pressed": opt.id === value ? "true" : "false",
      textContent: opt.label,
      onClick: () => {
        buttons.forEach((b, id) => {
          b.classList.toggle("active", id === opt.id);
          b.setAttribute("aria-pressed", id === opt.id ? "true" : "false");
        });
        if (typeof onSelect === "function") onSelect(opt.id);
      }
    });
    buttons.set(opt.id, btn);
    wrap.appendChild(btn);
  });
  return { node: wrap, setValue: (id) => buttons.forEach((b, k) => b.classList.toggle("active", k === id)) };
}

// Navigasi bawah (HP) / bilah samping (Admin di layar lebar)
export function createNav({ items, active, onSelect, className = "", label = "Navigasi" }) {
  const buttons = new Map();
  const inner = el("div", { className: "bottom-nav-inner" });
  items.forEach((it) => {
    const btn = el(
      "button",
      {
        type: "button",
        className: `nav-item ${it.id === active ? "active" : ""}`,
        "aria-current": it.id === active ? "page" : null,
        onClick: () => onSelect(it.id)
      },
      [
        createIcon(it.icon, 18),
        el("span", { className: "nav-label-short", textContent: it.short || it.label }),
        it.long ? el("span", { className: "nav-label-long", textContent: it.long }) : null
      ]
    );
    buttons.set(it.id, btn);
    inner.appendChild(btn);
  });
  const nav = el("nav", { className: `bottom-nav ${className}`.trim(), "aria-label": label }, [inner]);
  return {
    node: nav,
    setActive: (id) =>
      buttons.forEach((b, k) => {
        b.classList.toggle("active", k === id);
        if (k === id) b.setAttribute("aria-current", "page");
        else b.removeAttribute("aria-current");
      })
  };
}

// Modal / panel tarik. content: array node. Mengembalikan { close }.
export function openModal({ content, wide = false, label = "Dialog", onClose = null }) {
  const root = document.getElementById("modal-root");
  if (!root) return { close: () => {} };
  clearNode(root);

  const close = () => {
    document.removeEventListener("keydown", onKey);
    clearNode(root);
    if (typeof onClose === "function") onClose();
  };
  const onKey = (ev) => {
    if (ev.key === "Escape") close();
  };
  document.addEventListener("keydown", onKey);

  const panel = el("div", { className: `modal ${wide ? "modal-wide" : ""}`.trim() }, content);
  const backdrop = el(
    "div",
    {
      className: "modal-backdrop",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": label,
      onClick: (ev) => {
        if (ev.target === backdrop) close();
      }
    },
    [panel]
  );
  root.appendChild(backdrop);
  return { close, panel };
}

// Dialog konfirmasi untuk tindakan berisiko. Mengembalikan Promise<boolean>.
export function confirmDialog({
  title,
  message,
  confirmLabel = "Ya, lanjutkan",
  cancelLabel = "Batal",
  danger = false
}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      handle.close();
      resolve(val);
    };
    const handle = openModal({
      label: title,
      onClose: () => {
        if (!settled) {
          settled = true;
          resolve(false);
        }
      },
      content: [
        el("h2", { className: "h2", style: { marginBottom: "var(--s-2)" }, textContent: title }),
        el("p", { className: "lead", style: { marginBottom: "var(--s-5)", fontSize: "var(--fs-md)" }, textContent: message }),
        el("div", { className: "stack-sm" }, [
          el("button", {
            type: "button",
            className: `btn btn-block ${danger ? "btn-solid-danger" : "btn-primary"}`,
            textContent: confirmLabel,
            onClick: () => finish(true)
          }),
          el("button", {
            type: "button",
            className: "btn btn-ghost btn-block",
            textContent: cancelLabel,
            onClick: () => finish(false)
          })
        ])
      ]
    });
  });
}

// Tombol dengan keadaan memproses. Mengembalikan fungsi run(asyncFn) yang mengunci tombol selama berjalan.
export function lockButton(btn, busyText = "Memproses…") {
  return async (asyncFn) => {
    if (btn.disabled) return;
    const prev = Array.from(btn.childNodes).map((n) => n.cloneNode(true));
    btn.disabled = true;
    btn.textContent = busyText;
    try {
      return await asyncFn();
    } finally {
      btn.disabled = false;
      clearNode(btn);
      prev.forEach((n) => btn.appendChild(n));
    }
  };
}

export function whatsappUrl(raw) {
  const digits = String(raw || "").replace(/[^\d+]/g, "");
  if (!digits) return "";
  let norm = digits.replace(/^\+/, "");
  if (norm.startsWith("0")) norm = "62" + norm.slice(1);
  return `https://wa.me/${norm}`;
}
