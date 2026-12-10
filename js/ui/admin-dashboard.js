// Dasbor Admin (tampilan baru): Ringkasan, Pelanggan + Ekspor CSV, & Aktivitas + Stempel per Kasir
import {
  el,
  clearNode,
  formatWibDateTime,
  getWibDateKey,
  exportToCsv,
  showToast
} from "../utils.js";
import {
  fetchAdminDashboardBundle,
  undoCustomerLastStamp,
  deleteCustomerAdmin
} from "../db.js";
import { isSuperAdminEmail } from "../config.js";
import { createIcon } from "../icons.js";
import { renderAdminManageView } from "./admin-manage.js";
import { renderAdminStaffAndPosterView } from "./admin-staff.js";
import { createNav, badge, emptyState, confirmDialog } from "./kit.js";

const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function shortDate(dateKey) {
  const parts = String(dateKey || "").split("-");
  if (parts.length !== 3) return dateKey || "";
  return `${Number(parts[2])} ${MONTHS_ID[Number(parts[1]) - 1] || ""}`;
}

function computeAppendixBMetrics(customers = [], transactions = []) {
  const nowMs = Date.now();
  const todayKey = getWibDateKey(nowMs);
  const sevenDaysAgoMs = nowMs - 7 * 86400000;

  let stampsToday = 0;
  let stamps7Days = 0;
  let completedToday = 0;
  let redeemedToday = 0;

  // Petakan refTxId yang sudah di-void
  const voidedRefSet = new Set(
    transactions.filter((tx) => tx.type === "void" && tx.refTxId).map((tx) => tx.refTxId)
  );

  // Stempel per Kasir 7 Hari
  const cashierStatsMap = new Map();

  // Grafik 30 Hari
  const dayCountsMap = new Map();
  for (let i = 29; i >= 0; i--) {
    const key = getWibDateKey(nowMs - i * 86400000);
    dayCountsMap.set(key, 0);
  }

  transactions.forEach((tx) => {
    const ms = Number(tx.createdAtMillis || 0);
    const dKey = getWibDateKey(ms);
    const delta = Number(tx.stampsDelta || 0);

    if (tx.type === "stamp" || tx.type === "void") {
      if (dKey === todayKey) {
        stampsToday += delta;
      }
      if (ms >= sevenDaysAgoMs) {
        stamps7Days += delta;
        const staff = tx.staffEmail || "staf";
        if (!cashierStatsMap.has(staff)) {
          cashierStatsMap.set(staff, { email: staff, stampsGiven: 0, voidCount: 0, netStamps: 0 });
        }
        const entry = cashierStatsMap.get(staff);
        if (tx.type === "stamp") entry.stampsGiven += 1;
        if (tx.type === "void") entry.voidCount += 1;
        entry.netStamps += delta;
      }
      if (dayCountsMap.has(dKey)) {
        dayCountsMap.set(dKey, Math.max(0, (dayCountsMap.get(dKey) || 0) + delta));
      }
    }

    if (tx.type === "stamp" && Number(tx.completedCardsDelta) === 1 && !voidedRefSet.has(tx.id)) {
      if (dKey === todayKey) completedToday += 1;
    }

    if (tx.type === "redeem_voucher" && dKey === todayKey) {
      redeemedToday += 1;
    }
  });

  const newCustomersWeek = customers.filter((c) => Number(c.createdAtMillis || 0) >= sevenDaysAgoMs).length;
  const almostFullCount = customers.filter(
    (c) => Number(c.stamps || 0) >= Math.max(1, Number(c.cardTarget || 10) - 2)
  ).length;

  let totalAvailableVouchers = 0;
  let totalRedeemedCount = 0;
  let custWithAtLeast1 = 0;
  let custWithAtLeast2 = 0;
  const freqBuckets = { b1: 0, b2_3: 0, b4_6: 0, b7_10: 0, b11plus: 0 };

  customers.forEach((c) => {
    const v = Number(c.availableVouchers || 0);
    const r = Number(c.redeemedCount || 0);
    const ts = Number(c.totalStamps || 0);
    totalAvailableVouchers += v;
    totalRedeemedCount += r;
    if (ts >= 1) custWithAtLeast1 += 1;
    if (ts >= 2) custWithAtLeast2 += 1;

    if (ts === 1) freqBuckets.b1 += 1;
    else if (ts >= 2 && ts <= 3) freqBuckets.b2_3 += 1;
    else if (ts >= 4 && ts <= 6) freqBuckets.b4_6 += 1;
    else if (ts >= 7 && ts <= 10) freqBuckets.b7_10 += 1;
    else if (ts >= 11) freqBuckets.b11plus += 1;
  });

  const repeatPct = custWithAtLeast1 > 0 ? Math.round((custWithAtLeast2 / custWithAtLeast1) * 100) : 0;
  const totalVouchersAllTime = totalRedeemedCount + totalAvailableVouchers;
  const redemptionPct =
    totalVouchersAllTime > 0 ? Math.round((totalRedeemedCount / totalVouchersAllTime) * 100) : 0;
  const avgStampsPerDay = (Math.max(0, stamps7Days) / 7).toFixed(1);

  return {
    totalCustomers: customers.length,
    stampsToday: Math.max(0, stampsToday),
    stamps7Days: Math.max(0, stamps7Days),
    newCustomersWeek,
    almostFullCount,
    totalAvailableVouchers,
    completedToday,
    redeemedToday,
    avgStampsPerDay,
    repeatPct,
    redemptionPct,
    freqBuckets,
    cashierStats: Array.from(cashierStatsMap.values()),
    dailySeries: Array.from(dayCountsMap.entries()).map(([dateKey, count]) => ({ dateKey, count }))
  };
}

export function renderAdminDashboard({ currentUser, settings, onSettingsUpdated }) {
  const callerIsSuperAdmin = isSuperAdminEmail(currentUser?.email);
  let activeMenu = "ringkasan"; // "ringkasan" | "pelanggan" | "aktivitas" | "pengaturan" | "tim_poster"
  let bundle = { customers: [], transactions: [], fetchedAtMillis: 0 };
  let isLoading = true;
  let customerSearchQuery = "";
  let selectedStaffFilter = "ALL";

  const mainContentEl = el("div", { className: "admin-main" });

  const nav = createNav({
    className: "admin-nav",
    label: "Menu Dasbor Admin",
    active: activeMenu,
    items: [
      { id: "ringkasan", icon: "layout-dashboard", short: "Ringkas", long: "Ringkasan" },
      { id: "pelanggan", icon: "users", short: "Pelanggan", long: "Pelanggan" },
      { id: "aktivitas", icon: "activity", short: "Aktivitas", long: "Aktivitas" },
      { id: "pengaturan", icon: "settings", short: "Atur", long: "Pengaturan" },
      { id: "tim_poster", icon: "qr-code", short: "Tim", long: "Tim Kasir & Poster QR" }
    ],
    onSelect: (id) => {
      activeMenu = id;
      nav.setActive(id);
      renderCurrentMenu();
      window.scrollTo({ top: 0 });
    }
  });

  async function loadDashboardData() {
    isLoading = true;
    renderCurrentMenu();
    try {
      bundle = await fetchAdminDashboardBundle();
    } catch (err) {
      showToast(err.message);
    } finally {
      isLoading = false;
      renderCurrentMenu();
    }
  }

  function renderHeaderRefreshBar(title, subtitle) {
    return el("div", { className: "section-head" }, [
      el("div", {}, [
        el("h1", { className: "h1", textContent: title }),
        el("p", {
          className: "lead",
          textContent: `${subtitle} · Diperbarui: ${bundle.fetchedAtMillis ? formatWibDateTime(bundle.fetchedAtMillis) : "—"}`
        })
      ]),
      el("button", {
        type: "button",
        className: "btn btn-secondary btn-sm",
        icon: "refresh-cw",
        textContent: "Perbarui",
        onClick: loadDashboardData
      })
    ]);
  }

  function kpi(value, label, hint, extraClass = "") {
    return el("div", { className: `kpi ${extraClass}`.trim() }, [
      el("div", { className: "kpi-value", textContent: String(value) }),
      el("div", { className: "kpi-label", textContent: label }),
      hint ? el("div", { className: "kpi-hint", textContent: hint }) : null
    ]);
  }

  function renderRingkasanTab() {
    const m = computeAppendixBMetrics(bundle.customers, bundle.transactions);

    // 4 Angka Utama di Layar Pertama
    const primaryKpiGrid = el("div", { className: "kpi-grid has-hero" }, [
      kpi(m.stampsToday, "Stempel hari ini", `Stempel 7 hari: ${m.stamps7Days}`, "kpi-hero"),
      kpi(m.newCustomersWeek, "Pelanggan baru minggu ini", `Total pelanggan: ${m.totalCustomers}`),
      kpi(m.almostFullCount, "Hampir penuh", "Kurang 1–2 stempel lagi"),
      kpi(m.totalAvailableVouchers, "Voucher belum ditukar", `Hadiah ditukar hari ini: ${m.redeemedToday}`)
    ]);

    // Metrik Sekunder
    const secondaryGrid = el("div", { className: "kpi-grid cols-4" }, [
      kpi(m.completedToday, "Kartu penuh hari ini", "Reset otomatis +1 voucher", "kpi-sm"),
      kpi(m.avgStampsPerDay, "Rata-rata stempel per hari", "7 hari WIB terakhir", "kpi-sm"),
      kpi(`${m.repeatPct}%`, "Pelanggan kembali", "Total stempel ≥ 2", "kpi-sm"),
      kpi(`${m.redemptionPct}%`, "Hadiah ditukar", "Rasio penukaran voucher", "kpi-sm")
    ]);

    // Grafik Kunjungan & Stempel 30 Hari
    const maxDaily = Math.max(1, ...m.dailySeries.map((d) => d.count));
    const lastIdx = m.dailySeries.length - 1;
    const barsEl = el(
      "div",
      { className: "bars", role: "img", "aria-label": "Grafik stempel 30 hari terakhir" },
      m.dailySeries.map((d, idx) => {
        const heightPct = Math.max(3, Math.round((d.count / maxDaily) * 100));
        return el(
          "div",
          {
            className: `bar-col ${d.count > 0 ? "has-value" : ""} ${idx === lastIdx ? "today" : ""}`.replace(/\s+/g, " ").trim(),
            title: `${d.dateKey}: ${d.count} stempel`
          },
          [el("div", { className: "bar-fill", style: { height: `${heightPct}%` } })]
        );
      })
    );

    const chartCard = el("div", { className: "card stack-sm" }, [
      el("div", { className: "row-between" }, [
        el("div", {}, [
          el("h2", { className: "h3", textContent: "Kunjungan & stempel 30 hari" }),
          el("p", {
            className: "lead",
            textContent: m.stampsToday === 0 ? "Belum ada stempel hari ini" : `${m.stampsToday} stempel tercatat hari ini`
          })
        ]),
        badge(`Puncak ${maxDaily === 1 && m.dailySeries.every((d) => d.count === 0) ? 0 : maxDaily}/hari`, { icon: "trending-up" })
      ]),
      barsEl,
      el("div", { className: "bars-axis" }, [
        el("span", { textContent: shortDate(m.dailySeries[0]?.dateKey) }),
        el("span", { textContent: shortDate(m.dailySeries[Math.floor(lastIdx / 2)]?.dateKey) }),
        el("span", { textContent: "Hari ini" })
      ])
    ]);

    // Frekuensi Kunjungan (1 · 2-3 · 4-6 · 7-10 · 11+)
    const buckets = [
      { label: "1x", val: m.freqBuckets.b1 },
      { label: "2–3x", val: m.freqBuckets.b2_3 },
      { label: "4–6x", val: m.freqBuckets.b4_6 },
      { label: "7–10x", val: m.freqBuckets.b7_10 },
      { label: "11+x", val: m.freqBuckets.b11plus }
    ];
    const maxBucket = Math.max(1, ...buckets.map((b) => b.val));
    const freqCard = el("div", { className: "card stack" }, [
      el("div", {}, [
        el("h2", { className: "h3", textContent: "Frekuensi kunjungan" }),
        el("p", { className: "lead", textContent: "Pelanggan menurut total stempel seumur hidup" })
      ]),
      el(
        "div",
        { className: "stack-sm" },
        buckets.map((b) =>
          el("div", { className: "hbar-row" }, [
            el("span", { className: "label", textContent: b.label }),
            el("div", { className: "hbar-track" }, [
              el("div", { className: "hbar-fill", style: { width: `${b.val === 0 ? 0 : Math.max(4, Math.round((b.val / maxBucket) * 100))}%` } })
            ]),
            el("span", { className: "hbar-val", textContent: String(b.val) })
          ])
        )
      )
    ]);

    mainContentEl.appendChild(renderHeaderRefreshBar("Ringkasan toko", "Dasbor analitik Nabila Cosmetic"));
    mainContentEl.appendChild(primaryKpiGrid);
    mainContentEl.appendChild(secondaryGrid);
    mainContentEl.appendChild(el("div", { className: "grid-2" }, [chartCard, freqCard]));
  }

  function renderPelangganTab() {
    const searchInput = el("input", {
      type: "search",
      className: "input",
      placeholder: "Cari nama, kode, atau email…",
      value: customerSearchQuery,
      "aria-label": "Cari pelanggan",
      onInput: (ev) => {
        customerSearchQuery = ev.target.value;
        renderCustomerTableRows();
      }
    });

    const tableBody = el("div", { className: "dt-body" });
    const COLS = "1.5fr 1.4fr 1.3fr 1fr 1.6fr";

    function renderCustomerTableRows() {
      clearNode(tableBody);
      const q = customerSearchQuery.trim().toLowerCase();
      const filtered = bundle.customers.filter((c) => {
        if (!q) return true;
        return (
          (c.nameLower || "").includes(q) ||
          (c.uniqueCode || "").toLowerCase().includes(q) ||
          (c.email || "").toLowerCase().includes(q)
        );
      });

      if (!filtered.length) {
        tableBody.appendChild(el("div", { className: "dt-empty", textContent: "Tidak ada pelanggan yang cocok." }));
        return;
      }

      filtered.forEach((c) => {
        const canVoid = c.lastTxId && !String(c.lastTxId).startsWith("void_") && c.uid !== currentUser?.uid;
        const target = Number(c.cardTarget || 10);
        const pct = Math.min(100, Math.round((Number(c.stamps || 0) / Math.max(1, target)) * 100));

        const actions = [];
        if (canVoid) {
          actions.push(
            el("button", {
              type: "button",
              className: "btn btn-ghost btn-sm",
              textContent: "Batalkan Stempel",
              onClick: async () => {
                const ok = await confirmDialog({
                  title: "Batalkan stempel terakhir?",
                  message: `Stempel terakhir milik ${c.name || "pelanggan ini"} akan dibatalkan dan tercatat di riwayat.`,
                  confirmLabel: "Ya, batalkan stempel"
                });
                if (!ok) return;
                try {
                  await undoCustomerLastStamp(c.uid);
                  showToast(`Stempel terakhir ${c.name} berhasil dibatalkan.`);
                  await loadDashboardData();
                } catch (err) {
                  showToast(err.message);
                }
              }
            })
          );
        }
        if (callerIsSuperAdmin) {
          actions.push(
            el("button", {
              type: "button",
              className: "btn btn-danger btn-sm",
              icon: "trash-2",
              iconSize: 16,
              textContent: "Hapus Data",
              onClick: async () => {
                const ok = await confirmDialog({
                  title: "Hapus data pelanggan?",
                  message: `Data ${c.name || "pelanggan"} (${c.uniqueCode || "tanpa kode"}) akan dihapus permanen beserta stempel dan vouchernya. Tindakan ini tidak bisa dibatalkan.`,
                  confirmLabel: "Ya, hapus permanen",
                  danger: true
                });
                if (!ok) return;
                try {
                  await deleteCustomerAdmin(c.uid, c.uniqueCode || "");
                  showToast(`Data pelanggan ${c.name} berhasil dihapus.`);
                  await loadDashboardData();
                } catch (err) {
                  showToast(err.message);
                }
              }
            })
          );
        }
        if (!actions.length) actions.push(el("span", { className: "muted", textContent: "—" }));

        tableBody.appendChild(
          el("div", { className: "dt-row", style: { "--cols": COLS } }, [
            el("div", { className: "dt-cell is-primary", style: { flexDirection: "column", alignItems: "flex-start", gap: "2px" } }, [
              el("span", { textContent: c.name || "—" }),
              el("span", { className: "mono", style: { fontSize: "var(--fs-xs)", color: "var(--accent)", fontWeight: "600" }, textContent: c.uniqueCode || "—" })
            ]),
            el("div", { className: "dt-cell", dataset: { label: "Email" }, textContent: c.email || "—" }),
            el("div", { className: "dt-cell", dataset: { label: "Stempel" } }, [
              el("div", { style: { flex: "1", minWidth: "110px", display: "flex", flexDirection: "column", gap: "6px" } }, [
                el("span", { className: "num", textContent: `${c.stamps || 0}/${target} · total ${c.totalStamps || 0}` }),
                el("div", { className: "progress", style: { height: "6px" } }, [el("div", { className: "progress-fill", style: { width: `${pct}%` } })])
              ])
            ]),
            el("div", { className: "dt-cell", dataset: { label: "Voucher" } }, [
              el("span", { className: "icon-text", icon: "ticket", iconSize: 16, textContent: `${c.availableVouchers || 0} (ditukar ${c.redeemedCount || 0})` })
            ]),
            el("div", { className: "dt-cell is-actions" }, actions)
          ])
        );
      });
    }

    renderCustomerTableRows();

    mainContentEl.appendChild(renderHeaderRefreshBar("Daftar pelanggan", `${bundle.customers.length} pelanggan terdaftar`));
    mainContentEl.appendChild(
      el("div", { className: "card" }, [
        el("div", { className: "row-between wrap", style: { marginBottom: "var(--s-4)" } }, [
          el("div", { className: "input-search grow", style: { minWidth: "240px" } }, [createIcon("search", 18), searchInput]),
          el("button", {
            type: "button",
            className: "btn btn-secondary",
            icon: "download",
            textContent: "Ekspor CSV Pelanggan",
            onClick: () => {
              const headers = [
                "Nama Lengkap",
                "Kode Unik",
                "Email",
                "Stempel Aktif",
                "Target Kartu",
                "Kartu Selesai",
                "Voucher Tersedia",
                "Hadiah Ditukar",
                "Total Stempel",
                "Terdaftar (WIB)"
              ];
              const rows = bundle.customers.map((c) => [
                c.name || "",
                c.uniqueCode || "",
                c.email || "",
                c.stamps || 0,
                c.cardTarget || 10,
                c.completedCards || 0,
                c.availableVouchers || 0,
                c.redeemedCount || 0,
                c.totalStamps || 0,
                formatWibDateTime(c.createdAtMillis)
              ]);
              exportToCsv(`nabila-pelanggan-${getWibDateKey()}.csv`, headers, rows);
              showToast("Berkas CSV Pelanggan siap disimpan.");
            }
          })
        ]),
        el("div", { className: "dt" }, [
          el("div", { className: "dt-head", style: { "--cols": COLS } }, [
            el("span", { textContent: "Nama" }),
            el("span", { textContent: "Email (khusus admin)" }),
            el("span", { textContent: "Stempel" }),
            el("span", { textContent: "Voucher" }),
            el("span", { style: { textAlign: "right" }, textContent: "Tindakan" })
          ]),
          tableBody
        ])
      ])
    );
  }

  function renderAktivitasTab() {
    const m = computeAppendixBMetrics(bundle.customers, bundle.transactions);
    const staffEmails = Array.from(new Set(bundle.transactions.map((t) => t.staffEmail).filter(Boolean)));

    const staffSelect = el(
      "select",
      {
        className: "select",
        style: { maxWidth: "300px" },
        "aria-label": "Saring menurut kasir",
        onChange: (ev) => {
          selectedStaffFilter = ev.target.value;
          renderCurrentMenu();
        }
      },
      [
        el("option", { value: "ALL", selected: selectedStaffFilter === "ALL", textContent: "Semua Kasir & Admin" }),
        ...staffEmails.map((em) => el("option", { value: em, selected: selectedStaffFilter === em, textContent: em }))
      ]
    );

    const filteredTxs = bundle.transactions.filter(
      (tx) => selectedStaffFilter === "ALL" || tx.staffEmail === selectedStaffFilter
    );

    mainContentEl.appendChild(renderHeaderRefreshBar("Aktivitas & audit kasir", "Log transaksi dan laporan stempel per kasir"));

    // Tabel Stempel per Kasir (7 Hari)
    const STAFF_COLS = "2fr 1fr 1fr 1fr";
    mainContentEl.appendChild(
      el("div", { className: "card" }, [
        el("h2", { className: "h3", style: { marginBottom: "var(--s-3)" }, textContent: "Stempel per kasir (7 hari terakhir)" }),
        el("div", { className: "dt" }, [
          el("div", { className: "dt-head", style: { "--cols": STAFF_COLS } }, [
            el("span", { textContent: "Email staf kasir" }),
            el("span", { textContent: "Diberikan" }),
            el("span", { textContent: "Dibatalkan" }),
            el("span", { textContent: "Stempel bersih" })
          ]),
          ...(m.cashierStats.length
            ? m.cashierStats.map((st) =>
                el("div", { className: "dt-row", style: { "--cols": STAFF_COLS } }, [
                  el("div", { className: "dt-cell is-primary", textContent: st.email }),
                  el("div", { className: "dt-cell num", dataset: { label: "Diberikan" }, textContent: String(st.stampsGiven) }),
                  el("div", { className: "dt-cell num", dataset: { label: "Dibatalkan" }, textContent: String(st.voidCount) }),
                  el("div", { className: "dt-cell num", dataset: { label: "Bersih" }, style: { fontWeight: "700", color: "var(--accent)" }, textContent: String(st.netStamps) })
                ])
              )
            : [el("div", { className: "dt-empty", textContent: "Belum ada aktivitas stempel 7 hari terakhir." })])
        ])
      ])
    );

    // Log Transaksi Lengkap + Ekspor CSV Transaksi
    const TX_COLS = "1.3fr 1.5fr 1fr 1.4fr 1.6fr 0.9fr";
    const txRows = filteredTxs.length
      ? filteredTxs.map((tx) => {
          const custObj = bundle.customers.find((c) => c.uid === tx.customerUid);
          const isLatestTxOfCustomer =
            custObj && custObj.lastTxId === tx.id && tx.type === "stamp" && tx.customerUid !== currentUser?.uid;
          const typeLabel =
            tx.type === "stamp"
              ? "Beri Stempel"
              : tx.type === "redeem_voucher"
                ? `Tukar Hadiah (${tx.rewardTitle || ""})`
                : "Batalkan (Void)";
          const typeVariant = tx.type === "stamp" ? "success" : tx.type === "redeem_voucher" ? "" : "danger";

          return el("div", { className: "dt-row", style: { "--cols": TX_COLS } }, [
            el("div", { className: "dt-cell", dataset: { label: "Waktu" }, textContent: formatWibDateTime(tx.createdAtMillis) }),
            el("div", { className: "dt-cell", dataset: { label: "Jenis" } }, [badge(typeLabel, { variant: typeVariant })]),
            el("div", { className: "dt-cell mono", dataset: { label: "Kode" }, style: { fontWeight: "600" }, textContent: tx.customerCode || "—" }),
            el("div", { className: "dt-cell", dataset: { label: "Kasir" }, textContent: tx.staffEmail || "—" }),
            el("div", {
              className: "dt-cell num",
              dataset: { label: "Perubahan" },
              textContent: `Stempel: ${tx.stampsDelta > 0 ? "+" : ""}${tx.stampsDelta || 0} · Voucher: ${tx.vouchersDelta > 0 ? "+" : ""}${tx.vouchersDelta || 0}`
            }),
            el("div", { className: "dt-cell is-actions" }, [
              isLatestTxOfCustomer
                ? el("button", {
                    type: "button",
                    className: "btn btn-danger btn-sm",
                    textContent: "Batalkan",
                    onClick: async () => {
                      const ok = await confirmDialog({
                        title: "Batalkan transaksi ini?",
                        message: `Stempel terakhir untuk ${tx.customerCode || "pelanggan ini"} akan dibatalkan oleh Admin dan tercatat di riwayat.`,
                        confirmLabel: "Ya, batalkan",
                        danger: true
                      });
                      if (!ok) return;
                      try {
                        await undoCustomerLastStamp(tx.customerUid);
                        showToast(`Transaksi ${tx.customerCode} berhasil dibatalkan oleh Admin.`);
                        await loadDashboardData();
                      } catch (err) {
                        showToast(err.message);
                      }
                    }
                  })
                : el("span", { className: "muted", textContent: "—" })
            ])
          ]);
        })
      : [el("div", { className: "dt-empty", textContent: "Belum ada catatan transaksi." })];

    mainContentEl.appendChild(
      el("div", { className: "card" }, [
        el("div", { className: "row-between wrap", style: { marginBottom: "var(--s-4)" } }, [
          staffSelect,
          el("button", {
            type: "button",
            className: "btn btn-secondary",
            icon: "download",
            textContent: "Ekspor CSV Transaksi",
            onClick: () => {
              const headers = [
                "ID Transaksi",
                "Waktu (WIB)",
                "Jenis",
                "Kode Pelanggan",
                "Email Kasir",
                "Delta Stempel",
                "Delta Voucher",
                "Detail Hadiah / Ref Void"
              ];
              const rows = filteredTxs.map((tx) => [
                tx.id || "",
                formatWibDateTime(tx.createdAtMillis),
                tx.type || "",
                tx.customerCode || "",
                tx.staffEmail || "",
                tx.stampsDelta || 0,
                tx.vouchersDelta || 0,
                tx.rewardTitle || tx.refTxId || ""
              ]);
              exportToCsv(`nabila-transaksi-${getWibDateKey()}.csv`, headers, rows);
              showToast("Berkas CSV Transaksi siap disimpan.");
            }
          })
        ]),
        el("div", { className: "dt" }, [
          el("div", { className: "dt-head", style: { "--cols": TX_COLS } }, [
            el("span", { textContent: "Waktu (WIB)" }),
            el("span", { textContent: "Jenis" }),
            el("span", { textContent: "Kode pelanggan" }),
            el("span", { textContent: "Kasir" }),
            el("span", { textContent: "Perubahan" }),
            el("span", { style: { textAlign: "right" }, textContent: "Tindakan" })
          ]),
          ...txRows
        ])
      ])
    );
  }

  function renderCurrentMenu() {
    clearNode(mainContentEl);

    if (activeMenu === "pengaturan") {
      mainContentEl.appendChild(
        renderAdminManageView({
          currentUser,
          settings,
          onSettingsSaved: (newSettings) => {
            if (typeof onSettingsUpdated === "function") onSettingsUpdated(newSettings);
          }
        })
      );
      return;
    }

    if (activeMenu === "tim_poster") {
      mainContentEl.appendChild(
        renderAdminStaffAndPosterView({
          currentUser,
          settings
        })
      );
      return;
    }

    if (isLoading) {
      mainContentEl.appendChild(
        el("div", { className: "kpi-grid has-hero" }, [
          el("div", { className: "skeleton kpi-hero", style: { height: "128px" } }),
          el("div", { className: "skeleton", style: { height: "110px" } }),
          el("div", { className: "skeleton", style: { height: "110px" } }),
          el("div", { className: "skeleton", style: { height: "110px" } })
        ])
      );
      return;
    }

    if (activeMenu === "ringkasan") {
      renderRingkasanTab();
    } else if (activeMenu === "pelanggan") {
      renderPelangganTab();
    } else if (activeMenu === "aktivitas") {
      renderAktivitasTab();
    }
  }

  loadDashboardData();

  return el("div", { className: "admin-shell" }, [nav.node, mainContentEl]);
}
