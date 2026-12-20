/* ==================================================
   FitTrack - Logika Aplikasi (script.js)
   Penyimpanan: localStorage | Grafik: Chart.js
   ================================================== */

// ==========================================
// 1. STATE & MANAJEMEN LOCALSTORAGE
// ==========================================
const STORAGE_KEY = 'fittrack_wellness_data_v1';

let appData = {
    gym: [],          // { id, date, split, exercise, weight, sets, reps, notes }
    restDays: [],     // { id, date, activity, notes }
    sleep: [],        // { id, date, start, end, duration, quality }
    water: {},        // { "YYYY-MM-DD": totalMl }
    waterTarget: 2500 // default ml
};

let sleepChartInstance = null;
let waterChartInstance = null;
let currentEvalPeriod = 'weekly'; // 'weekly' | 'monthly' | 'yearly'

// Muat data dari localStorage
function loadData() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            appData = {
                gym: Array.isArray(parsed.gym) ? parsed.gym : [],
                restDays: Array.isArray(parsed.restDays) ? parsed.restDays : [],
                sleep: Array.isArray(parsed.sleep) ? parsed.sleep : [],
                water: parsed.water && typeof parsed.water === 'object' ? parsed.water : {},
                waterTarget: Number(parsed.waterTarget) || 2500
            };
        }
    } catch (err) {
        console.error('Gagal memuat data:', err);
    }
}

// Simpan data ke localStorage
function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    } catch (err) {
        console.error('Gagal menyimpan data:', err);
    }
}

// ==========================================
// 2. UTILITAS TANGGAL, JAM REAL-TIME & TOAST
// ==========================================
function updateRealtimeClock() {
    const clockEl = document.getElementById('realtime-clock');
    if (!clockEl) return;
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    clockEl.textContent = `${h}:${m}:${s}`;
}

function getTodayStr() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDateID(dateStr) {
    if (!dateStr) return '-';
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function formatShortDayID(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' });
}

function getLastNDays(n) {
    const days = [];
    const today = new Date();
    for (let i = n - 1; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        days.push(`${year}-${month}-${day}`);
    }
    return days;
}

function getCurrentYearMonths() {
    const year = new Date().getFullYear();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return monthNames.map((name, idx) => ({
        key: `${year}-${String(idx + 1).padStart(2, '0')}`,
        label: name,
        fullLabel: `${name} ${year}`
    }));
}

let toastTimer;
function showToast(msg) {
    const toast = document.getElementById('toast');
    document.getElementById('toast-message').textContent = msg;
    toast.classList.remove('hidden');
    toast.classList.add('flex');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.add('hidden');
        toast.classList.remove('flex');
    }, 2800);
}

// ==========================================
// 3. NAVIGASI TAB
// ==========================================
const TAB_LABELS = {
    dashboard: 'Beranda',
    gym: 'Progres Gym',
    rest: 'Rest Day',
    sleep: 'Jam Tidur',
    water: 'Minum Air',
    weekly: 'Evaluasi Progres'
};

const TAB_ICONS = {
    dashboard: '<svg class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg>',
    gym: '<svg class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6.5 6.5h11m-11 11h11M4 10v4m16-4v4M7 7v10m10-10v10"/></svg>',
    rest: '<svg class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
    sleep: '<svg class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>',
    water: '<svg class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z"/></svg>',
    weekly: '<svg class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>'
};

function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    const activeSection = document.getElementById(`tab-${tabName}`);
    if (activeSection) activeSection.classList.remove('hidden');

    // Update label halaman aktif di header
    const headerBadge = document.getElementById('header-active-tab');
    if (headerBadge && TAB_LABELS[tabName]) {
        headerBadge.textContent = TAB_LABELS[tabName];
    }

    // Update ikon tombol utama sesuai halaman aktif
    const triggerIcon = document.getElementById('radial-trigger-icon');
    if (triggerIcon && TAB_ICONS[tabName]) {
        triggerIcon.innerHTML = TAB_ICONS[tabName];
    }

    // Tandai menu aktif pada roda jam
    document.querySelectorAll('.radial-item').forEach(btn => {
        if (btn.dataset.tab === tabName) {
            btn.classList.add('ring-2', 'ring-lime-400/75');
        } else {
            btn.classList.remove('ring-2', 'ring-lime-400/75');
        }
    });

    // Render ulang sesuai tab aktif
    if (tabName === 'dashboard') renderDashboard();
    if (tabName === 'gym') renderGymList();
    if (tabName === 'rest') renderRestList();
    if (tabName === 'sleep') renderSleepList();
    if (tabName === 'water') renderWaterSection();
    if (tabName === 'weekly') renderWeeklyEvaluation();
}

// ==========================================
// 4. MODUL DASHBOARD HARI INI
// ==========================================
function renderDashboard() {
    const today = getTodayStr();
    document.getElementById('today-date-label').textContent = formatDateID(today);

    // Gym / Rest Day hari ini
    const todayGyms = appData.gym.filter(g => g.date === today);
    const todayRest = appData.restDays.find(r => r.date === today);

    if (todayGyms.length > 0) {
        document.getElementById('dash-gym-count').innerHTML = `${todayGyms.length} <span class="text-base font-normal text-zinc-400">gerakan</span>`;
        const splits = [...new Set(todayGyms.map(g => g.split))].join(', ');
        document.getElementById('dash-gym-split').textContent = `Split: ${splits}`;
    } else if (todayRest) {
        document.getElementById('dash-gym-count').innerHTML = `<span class="text-amber-400">Rest Day</span>`;
        document.getElementById('dash-gym-split').textContent = `Kegiatan: ${todayRest.activity}`;
    } else {
        document.getElementById('dash-gym-count').innerHTML = `0 <span class="text-base font-normal text-zinc-400">gerakan</span>`;
        document.getElementById('dash-gym-split').textContent = 'Belum ada catatan latihan hari ini';
    }

    // Tidur hari ini
    const todaySleep = appData.sleep.find(s => s.date === today);
    if (todaySleep) {
        document.getElementById('dash-sleep-hours').innerHTML = `${todaySleep.duration} <span class="text-base font-normal text-zinc-400">jam</span>`;
        document.getElementById('dash-sleep-quality').textContent = `Kualitas: ${todaySleep.quality} (${todaySleep.start} - ${todaySleep.end})`;
    } else {
        document.getElementById('dash-sleep-hours').innerHTML = `0 <span class="text-base font-normal text-zinc-400">jam</span>`;
        document.getElementById('dash-sleep-quality').textContent = 'Belum ada catatan tidur hari ini';
    }

    // Minum air hari ini
    const todayWater = appData.water[today] || 0;
    const waterTarget = appData.waterTarget || 2500;
    const waterPct = Math.min(100, Math.round((todayWater / waterTarget) * 100));
    document.getElementById('dash-water-ml').textContent = todayWater;
    document.getElementById('dash-water-target').textContent = waterTarget;
    document.getElementById('dash-water-pct').textContent = `${waterPct}%`;
    document.getElementById('dash-water-bar').style.width = `${waterPct}%`;

    // Aktivitas terbaru (gabungan gym, rest day & tidur)
    const recentItems = [
        ...appData.gym.map(g => ({
            type: 'gym',
            date: g.date,
            title: `${g.exercise} (${g.split})`,
            detail: `${g.weight} kg × ${g.sets} set × ${g.reps} rep`,
            badge: 'Gym',
            badgeClass: 'bg-lime-400/15 text-lime-300'
        })),
        ...appData.restDays.map(r => ({
            type: 'rest',
            date: r.date,
            title: `Rest Day: ${r.activity}`,
            detail: r.notes ? r.notes : 'Hari pemulihan & istirahat',
            badge: 'Rest Day',
            badgeClass: 'bg-amber-500/15 text-amber-400'
        })),
        ...appData.sleep.map(s => ({
            type: 'sleep',
            date: s.date,
            title: `Tidur ${s.duration} jam`,
            detail: `${s.start} - ${s.end} • Kualitas: ${s.quality}`,
            badge: 'Tidur',
            badgeClass: 'bg-violet-500/15 text-violet-400'
        }))
    ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

    const recentContainer = document.getElementById('dash-recent-list');
    if (recentItems.length === 0) {
        recentContainer.innerHTML = `<p class="text-sm text-zinc-500 text-center py-6">Belum ada aktivitas tercatat. Mulai catat latihan gym, jam tidur, atau minum air Anda hari ini.</p>`;
    } else {
        recentContainer.innerHTML = recentItems.map(item => `
            <div class="flex items-center justify-between p-3 rounded-xl bg-zinc-950/70 border border-zinc-800/80">
                <div class="flex items-center gap-3">
                    <span class="px-2.5 py-1 rounded-lg text-xs font-semibold ${item.badgeClass}">${item.badge}</span>
                    <div>
                        <p class="text-sm font-medium text-white">${item.title}</p>
                        <p class="text-xs text-zinc-400">${item.detail}</p>
                    </div>
                </div>
                <span class="text-xs text-zinc-500 shrink-0">${formatDateID(item.date)}</span>
            </div>
        `).join('');
    }
}

function quickAddWater(amount) {
    const today = getTodayStr();
    appData.water[today] = (appData.water[today] || 0) + amount;
    saveData();
    renderDashboard();
    showToast(`+${amount} ml air ditambahkan!`);
}

// ==========================================
// 5. MODUL PROGRES GYM
// ==========================================
function updateGymSplitOptions() {
    const uniqueSplits = [...new Set(appData.gym.map(g => g.split).filter(Boolean))].sort((a, b) => a.localeCompare(b));

    // Perbarui saran ketik otomatis dari kategori yang pernah diinput
    const datalist = document.getElementById('gym-split-suggestions');
    if (datalist) {
        datalist.innerHTML = uniqueSplits.map(s => `<option value="${s.replace(/"/g, '&quot;')}"></option>`).join('');
    }

    // Perbarui opsi filter riwayat secara dinamis
    const filterSelect = document.getElementById('gym-filter-split');
    if (filterSelect) {
        const currentVal = filterSelect.value || 'ALL';
        filterSelect.innerHTML = `<option value="ALL">Semua Kategori</option>` +
            uniqueSplits.map(s => `<option value="${s.replace(/"/g, '&quot;')}">${s}</option>`).join('');
        filterSelect.value = uniqueSplits.includes(currentVal) ? currentVal : 'ALL';
    }
}

function renderGymList() {
    updateGymSplitOptions();
    const filter = document.getElementById('gym-filter-split').value;
    const list = appData.gym
        .filter(g => filter === 'ALL' || g.split === filter)
        .sort((a, b) => b.date.localeCompare(a.date));

    const container = document.getElementById('gym-history-list');
    if (list.length === 0) {
        container.innerHTML = `<div class="text-center py-10 text-zinc-500 text-sm">Belum ada riwayat latihan untuk kategori ini.</div>`;
        return;
    }

    container.innerHTML = list.map(item => `
        <div class="p-4 rounded-xl bg-zinc-950/80 border border-zinc-800/80 hover:border-lime-400/35 transition-all flex items-start justify-between gap-3">
            <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="px-2 py-0.5 rounded-md bg-lime-400/15 text-lime-300 text-xs font-semibold">${item.split}</span>
                    <span class="text-xs text-zinc-400">${formatDateID(item.date)}</span>
                </div>
                <h4 class="text-base font-semibold text-white">${item.exercise}</h4>
                <div class="flex flex-wrap gap-3 text-xs text-zinc-300 pt-0.5">
                    <span class="bg-zinc-900 px-2 py-1 rounded-lg border border-zinc-800">Beban: <strong class="text-lime-400">${item.weight} kg</strong></span>
                    <span class="bg-zinc-900 px-2 py-1 rounded-lg border border-zinc-800">Set: <strong class="text-white">${item.sets}</strong></span>
                    <span class="bg-zinc-900 px-2 py-1 rounded-lg border border-zinc-800">Rep: <strong class="text-white">${item.reps}</strong></span>
                </div>
                ${item.notes ? `<p class="text-xs text-zinc-400 italic pt-1">"${item.notes}"</p>` : ''}
            </div>
            <button onclick="deleteGym('${item.id}')" title="Hapus" class="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all shrink-0">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            </button>
        </div>
    `).join('');
}

function deleteGym(id) {
    appData.gym = appData.gym.filter(g => g.id !== id);
    saveData();
    renderGymList();
    showToast('Catatan latihan dihapus.');
}

// ==========================================
// 6. MODUL REST DAY
// ==========================================
function setRestScene(scene) {
    const box = document.getElementById('rest-character-box');
    const badge = document.getElementById('rest-mood-badge');
    const text = document.getElementById('rest-mood-text');
    if (!box || !badge || !text) return;

    const configs = {
        walk: {
            boxClass: 'scene-walk w-full rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-500/10 to-zinc-950/90 p-3.5 text-center transition-all duration-300',
            badgeText: 'Jalan Santai',
            badgeClass: 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30',
            text: 'Jalan santai & pemulihan aktif bikin otot pulih lebih cepat!',
            textClass: 'text-xs font-medium text-amber-200 mt-1',
            btnActive: 'rest-preset-btn py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 transition-all'
        },
        stretch: {
            boxClass: 'scene-stretch w-full rounded-2xl border border-lime-400/30 bg-gradient-to-b from-lime-400/10 to-zinc-950/90 p-3.5 text-center transition-all duration-300',
            badgeText: 'Stretching',
            badgeClass: 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-lime-400/20 text-lime-300 border border-lime-400/30',
            text: 'Peregangan membantu melemaskan otot kaku & meningkatkan fleksibilitas!',
            textClass: 'text-xs font-medium text-lime-200 mt-1',
            btnActive: 'rest-preset-btn py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-lime-400/20 text-lime-300 border border-lime-400/30 transition-all'
        },
        cycle: {
            boxClass: 'scene-cycle w-full rounded-2xl border border-sky-400/30 bg-gradient-to-b from-sky-400/10 to-zinc-950/90 p-3.5 text-center transition-all duration-300',
            badgeText: 'Bersepeda',
            badgeClass: 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-400/20 text-sky-300 border border-sky-400/30',
            text: 'Bersepeda santai melancarkan sirkulasi darah tanpa membebani sendi!',
            textClass: 'text-xs font-medium text-sky-200 mt-1',
            btnActive: 'rest-preset-btn py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-sky-400/20 text-sky-300 border border-sky-400/30 transition-all'
        }
    };

    const cfg = configs[scene] || configs.walk;
    box.className = cfg.boxClass;
    badge.textContent = cfg.badgeText;
    badge.className = cfg.badgeClass;
    text.textContent = cfg.text;
    text.className = cfg.textClass;

    document.querySelectorAll('.rest-preset-btn').forEach(btn => {
        if (btn.dataset.restPreset === scene) {
            btn.className = cfg.btnActive;
        } else {
            btn.className = 'rest-preset-btn py-1.5 px-2 rounded-lg text-[11px] font-semibold text-zinc-400 hover:text-white transition-all';
        }
    });
}

function selectRestActivityPreset(scene) {
    setRestScene(scene);
    const input = document.getElementById('rest-activity');
    if (!input) return;
    const labels = {
        walk: 'Jalan santai',
        stretch: 'Stretching',
        cycle: 'Bersepeda santai'
    };
    input.value = labels[scene] || '';
    input.focus();
}

function detectRestSceneFromInput(val) {
    const lower = (val || '').toLowerCase();
    if (lower.includes('sepeda') || lower.includes('gowes') || lower.includes('bike') || lower.includes('cycling')) {
        setRestScene('cycle');
    } else if (lower.includes('stretch') || lower.includes('strech') || lower.includes('regang') || lower.includes('yoga') || lower.includes('foam')) {
        setRestScene('stretch');
    } else if (lower.includes('jalan') || lower.includes('walk') || lower.includes('santai')) {
        setRestScene('walk');
    }
}

function renderRestList() {
    const list = [...appData.restDays].sort((a, b) => b.date.localeCompare(a.date));
    const container = document.getElementById('rest-history-list');

    if (list.length === 0) {
        container.innerHTML = `<div class="text-center py-10 text-zinc-500 text-sm">Belum ada catatan Rest Day.</div>`;
        return;
    }

    container.innerHTML = list.map(item => `
        <div class="p-4 rounded-xl bg-zinc-950/80 border border-zinc-800/80 hover:border-amber-500/35 transition-all flex items-start justify-between gap-3">
            <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 text-xs font-semibold">Rest Day</span>
                    <span class="text-xs text-zinc-400">${formatDateID(item.date)}</span>
                </div>
                <h4 class="text-base font-semibold text-white">${item.activity}</h4>
                ${item.notes ? `<p class="text-xs text-zinc-400 italic pt-0.5">"${item.notes}"</p>` : ''}
            </div>
            <button onclick="deleteRest('${item.id}')" title="Hapus" class="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all shrink-0">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            </button>
        </div>
    `).join('');
}

function deleteRest(id) {
    appData.restDays = appData.restDays.filter(r => r.id !== id);
    saveData();
    renderRestList();
    showToast('Catatan Rest Day dihapus.');
}

// ==========================================
// 7. MODUL JAM TIDUR
// ==========================================
function calculateSleepDuration(startStr, endStr) {
    if (!startStr || !endStr) return 0;
    const [sh, sm] = startStr.split(':').map(Number);
    const [eh, em] = endStr.split(':').map(Number);
    let startMin = sh * 60 + sm;
    let endMin = eh * 60 + em;
    if (endMin <= startMin) {
        endMin += 24 * 60; // melewati tengah malam
    }
    return parseFloat(((endMin - startMin) / 60).toFixed(1));
}

function updateSleepDurationPreview() {
    const start = document.getElementById('sleep-start').value;
    const end = document.getElementById('sleep-end').value;
    const duration = calculateSleepDuration(start, end);
    document.getElementById('sleep-duration-preview').textContent = `${duration} jam`;

    const badge = document.getElementById('sleep-mood-badge');
    const text = document.getElementById('sleep-mood-text');
    if (badge && text) {
        if (duration >= 7) {
            badge.textContent = 'Tidur Ideal';
            badge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-lime-400/20 text-lime-300 border border-lime-400/30';
            text.textContent = 'Durasi tidur optimal untuk pemulihan otot & energi besok!';
            text.className = 'text-xs font-medium text-violet-200 mt-1';
        } else if (duration >= 5) {
            badge.textContent = 'Cukup Tidur';
            badge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30';
            text.textContent = 'Lumayan, tapi usahakan tambah sedikit lagi agar mencapai ≥ 7 jam.';
            text.className = 'text-xs font-medium text-amber-200 mt-1';
        } else {
            badge.textContent = 'Kurang Tidur';
            badge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30';
            text.textContent = 'Durasi tidur terlalu singkat! Tubuh butuh istirahat lebih lama.';
            text.className = 'text-xs font-medium text-rose-200 mt-1';
        }
    }
}

function renderSleepList() {
    const list = [...appData.sleep].sort((a, b) => b.date.localeCompare(a.date));
    const container = document.getElementById('sleep-history-list');

    if (list.length === 0) {
        container.innerHTML = `<div class="text-center py-10 text-zinc-500 text-sm">Belum ada catatan jam tidur.</div>`;
        return;
    }

    container.innerHTML = list.map(item => {
        const isIdeal = item.duration >= 7;
        return `
            <div class="p-4 rounded-xl bg-zinc-950/80 border border-zinc-800/80 flex items-center justify-between gap-3">
                <div class="space-y-1">
                    <div class="flex items-center gap-2">
                        <span class="text-sm font-semibold text-white">${formatDateID(item.date)}</span>
                        <span class="px-2 py-0.5 rounded-md text-xs font-semibold ${isIdeal ? 'bg-lime-400/15 text-lime-300' : 'bg-amber-500/15 text-amber-400'}">${item.duration} jam</span>
                    </div>
                    <p class="text-xs text-zinc-400">Jam ${item.start} — ${item.end} • Kualitas: <span class="text-violet-300 font-medium">${item.quality}</span></p>
                </div>
                <button onclick="deleteSleep('${item.id}')" title="Hapus" class="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                </button>
            </div>
        `;
    }).join('');
}

function deleteSleep(id) {
    appData.sleep = appData.sleep.filter(s => s.id !== id);
    saveData();
    renderSleepList();
    showToast('Catatan tidur dihapus.');
}

// ==========================================
// 8. MODUL MINUM AIR & ANIMASI KARAKTER
// ==========================================
let drinkAnimTimer;

function updateWaterCharacter(pct) {
    const box = document.getElementById('water-character-box');
    const badge = document.getElementById('water-mood-badge');
    const stagePct = document.getElementById('water-stage-pct');
    const moodText = document.getElementById('water-mood-text');
    const aura = document.getElementById('water-char-aura');
    const bottleFill = document.getElementById('bottle-water-fill');
    if (!box || !badge || !stagePct || !moodText) return;

    stagePct.textContent = `${pct}% dari target`;

    // Tinggi air di dalam botol (dari kosong hingga penuh)
    if (bottleFill) {
        const maxH = 26;
        const fillH = Math.max(4, Math.round((pct / 100) * maxH));
        bottleFill.setAttribute('height', fillH);
        bottleFill.setAttribute('y', 37 - fillH);
    }

    box.classList.remove('state-thirsty', 'state-moderate', 'state-almost', 'state-relieved');

    if (pct >= 100) {
        box.classList.add('state-relieved');
        box.className = 'state-relieved w-full rounded-2xl border border-lime-400/35 bg-gradient-to-b from-lime-400/15 to-zinc-950/90 p-4 transition-all duration-500';
        badge.textContent = 'Lega & Segar!';
        badge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-lime-400/20 text-lime-300 border border-lime-400/30';
        moodText.textContent = 'Mantap! Target minum air hari ini sudah terpenuhi, tubuh terasa segar!';
        moodText.className = 'text-xs font-medium text-lime-200 mt-1';
        if (aura) aura.setAttribute('fill', 'rgba(163, 230, 53, 0.16)');
    } else if (pct >= 75) {
        box.classList.add('state-almost');
        box.className = 'state-almost w-full rounded-2xl border border-sky-400/35 bg-gradient-to-b from-sky-400/15 to-zinc-950/90 p-4 transition-all duration-500';
        badge.textContent = 'Hampir Lega';
        badge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-400/20 text-sky-300 border border-sky-400/30';
        moodText.textContent = 'Sedikit lagi mencapai target! Tubuh sudah terasa jauh lebih segar.';
        moodText.className = 'text-xs font-medium text-sky-200 mt-1';
        if (aura) aura.setAttribute('fill', 'rgba(56, 189, 248, 0.15)');
    } else if (pct >= 36) {
        box.classList.add('state-moderate');
        box.className = 'state-moderate w-full rounded-2xl border border-sky-500/30 bg-gradient-to-b from-sky-500/10 to-zinc-950/90 p-4 transition-all duration-500';
        badge.textContent = 'Mulai Segar';
        badge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30';
        moodText.textContent = 'Lumayan terhidrasi, lanjutkan minum air secara berkala ya!';
        moodText.className = 'text-xs font-medium text-sky-200 mt-1';
        if (aura) aura.setAttribute('fill', 'rgba(56, 189, 248, 0.13)');
    } else {
        box.classList.add('state-thirsty');
        box.className = 'state-thirsty w-full rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-500/10 to-zinc-950/90 p-4 transition-all duration-500';
        badge.textContent = 'Haus';
        badge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30';
        moodText.textContent = 'Haus banget! Yuk mulai minum air agar tubuh tidak dehidrasi.';
        moodText.className = 'text-xs font-medium text-amber-200 mt-1';
        if (aura) aura.setAttribute('fill', 'rgba(245, 158, 11, 0.12)');
    }
}

function triggerDrinkAnimation() {
    const box = document.getElementById('water-character-box');
    if (!box) return;
    box.classList.remove('is-drinking');
    void box.offsetWidth; // reset animasi agar bisa diputar ulang langsung
    box.classList.add('is-drinking');
    clearTimeout(drinkAnimTimer);
    drinkAnimTimer = setTimeout(() => {
        box.classList.remove('is-drinking');
    }, 1250);
}

function renderWaterSection() {
    const selectedDate = document.getElementById('water-date').value || getTodayStr();
    const currentMl = appData.water[selectedDate] || 0;
    const target = appData.waterTarget;
    const pct = Math.min(100, Math.round((currentMl / target) * 100));

    document.getElementById('water-target-input').value = target;
    document.getElementById('water-target-label').textContent = target;
    document.getElementById('water-current-ml').textContent = currentMl;
    document.getElementById('water-percent-label').textContent = `${pct}%`;

    // Update animasi karakter orang minum air
    updateWaterCharacter(pct);

    // Update lingkaran SVG progress (keliling = 2 * pi * 52 = 326.72)
    const circumference = 326.72;
    const offset = circumference - (pct / 100) * circumference;
    document.getElementById('water-circle-progress').style.strokeDashoffset = offset;

    // Render riwayat air per tanggal
    const entries = Object.entries(appData.water)
        .filter(([, ml]) => ml > 0)
        .sort(([dateA], [dateB]) => dateB.localeCompare(dateA));

    const container = document.getElementById('water-history-list');
    if (entries.length === 0) {
        container.innerHTML = `<div class="text-center py-10 text-zinc-500 text-sm">Belum ada catatan konsumsi air.</div>`;
        return;
    }

    container.innerHTML = entries.map(([date, ml]) => {
        const dayPct = Math.min(100, Math.round((ml / target) * 100));
        const met = ml >= target;
        return `
            <div class="p-4 rounded-xl bg-zinc-950/80 border border-zinc-800/80 flex items-center justify-between gap-3">
                <div class="flex-1 space-y-1.5">
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-semibold text-white">${formatDateID(date)}</span>
                        <span class="text-xs font-bold ${met ? 'text-lime-400' : 'text-sky-400'}">${ml} / ${target} ml (${dayPct}%)</span>
                    </div>
                    <div class="w-full bg-zinc-800 rounded-full h-2 overflow-hidden">
                        <div class="${met ? 'bg-lime-400' : 'bg-sky-400'} h-2 rounded-full transition-all" style="width: ${dayPct}%"></div>
                    </div>
                </div>
                <button onclick="deleteWaterDate('${date}')" title="Hapus" class="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                </button>
            </div>
        `;
    }).join('');
}

function saveWaterTarget() {
    const val = parseInt(document.getElementById('water-target-input').value, 10);
    if (val && val >= 500) {
        appData.waterTarget = val;
        saveData();
        renderWaterSection();
        showToast(`Target air harian diubah menjadi ${val} ml.`);
    }
}

function addWaterForSelectedDate(amount) {
    const date = document.getElementById('water-date').value || getTodayStr();
    appData.water[date] = (appData.water[date] || 0) + amount;
    saveData();
    renderWaterSection();
    triggerDrinkAnimation();
    showToast(`+${amount} ml air ditambahkan!`);
}

function deleteWaterDate(date) {
    delete appData.water[date];
    saveData();
    renderWaterSection();
    showToast('Catatan air dihapus.');
}

// ==========================================
// 9. MODUL EVALUASI (MINGGUAN / BULANAN / TAHUNAN)
// ==========================================
function setEvalPeriod(period) {
    currentEvalPeriod = period;
    renderWeeklyEvaluation();
}

function renderWeeklyEvaluation() {
    document.querySelectorAll('.eval-period-btn').forEach(btn => {
        if (btn.dataset.period === currentEvalPeriod) {
            btn.className = 'eval-period-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-lime-400/20 text-lime-300 border border-lime-400/35 transition-all';
        } else {
            btn.className = 'eval-period-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-400 hover:text-white transition-all';
        }
    });

    document.getElementById('weekly-water-target-note').textContent = `Target harian: ${appData.waterTarget} ml`;

    let gymDaysCount = 0;
    let restDaysCount = 0;
    let totalGymExercises = 0;
    let sleepDataArr = [];
    let waterDataArr = [];
    let labels = [];
    let tableRowsHtml = '';
    let gymTargetThreshold = 3;
    let periodLabelText = '7 hari terakhir';

    if (currentEvalPeriod === 'weekly' || currentEvalPeriod === 'monthly') {
        const isWeekly = currentEvalPeriod === 'weekly';
        const numDays = isWeekly ? 7 : 30;
        const days = getLastNDays(numDays);
        gymTargetThreshold = isWeekly ? 3 : 12;
        periodLabelText = isWeekly ? '7 hari terakhir' : '30 hari terakhir';

        document.getElementById('weekly-range-label').textContent = `${formatDateID(days[0])} — ${formatDateID(days[days.length - 1])}`;
        document.getElementById('sleep-chart-title').textContent = `Tren Jam Tidur (${numDays} Hari Terakhir)`;
        document.getElementById('water-chart-title').textContent = `Tren Konsumsi Air (${numDays} Hari Terakhir)`;
        document.getElementById('eval-table-title').textContent = `Tabel Rekap Harian (${numDays} Hari Terakhir)`;
        document.getElementById('eval-table-col1').textContent = 'Tanggal';

        // Hanya tampilkan tanggal yang benar-benar memiliki catatan
        const recordedRows = [];
        [...days].reverse().forEach(date => {
            const dayGyms = appData.gym.filter(g => g.date === date);
            const dayRest = appData.restDays.find(r => r.date === date);
            const daySleep = appData.sleep.find(s => s.date === date);
            const sleepDur = daySleep ? daySleep.duration : 0;
            const dayWater = appData.water[date] || 0;

            if (dayGyms.length === 0 && !dayRest && sleepDur === 0 && dayWater === 0) {
                return;
            }

            const gymSplits = [...new Set(dayGyms.map(g => g.split))].join(', ');
            let activityCell = '';
            if (dayGyms.length > 0 && dayRest) {
                activityCell = `
                    <div><span class="text-lime-400 font-medium">${gymSplits}</span> <span class="text-xs text-zinc-500">(${dayGyms.length} gerak)</span></div>
                    <div class="text-xs text-amber-400 mt-0.5">Rest Day: ${dayRest.activity}</div>
                `;
            } else if (dayGyms.length > 0) {
                activityCell = `<span class="text-lime-400 font-medium">${gymSplits}</span> <span class="text-xs text-zinc-500">(${dayGyms.length} gerak)</span>`;
            } else if (dayRest) {
                activityCell = `<span class="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 text-xs font-semibold mr-1.5">Rest Day</span><span class="text-zinc-300 text-xs">${dayRest.activity}</span>`;
            } else {
                activityCell = `<span class="text-zinc-600">-</span>`;
            }

            const sleepOk = sleepDur >= 7;
            const waterOk = dayWater >= appData.waterTarget;
            let statusBadge = '';
            if (sleepOk && waterOk) {
                statusBadge = `<span class="px-2.5 py-1 rounded-full bg-lime-400/15 text-lime-300 text-xs font-semibold">Optimal</span>`;
            } else if (sleepOk || waterOk || dayGyms.length > 0 || dayRest) {
                statusBadge = `<span class="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 text-xs font-semibold">Cukup</span>`;
            }

            recordedRows.push(`
                <tr class="hover:bg-zinc-800/40 transition-colors">
                    <td class="py-3 px-3 font-medium text-white whitespace-nowrap">${formatDateID(date)}</td>
                    <td class="py-3 px-3 text-zinc-300">${activityCell}</td>
                    <td class="py-3 px-3 whitespace-nowrap ${sleepOk ? 'text-violet-400 font-semibold' : 'text-zinc-400'}">
                        ${sleepDur > 0 ? `${sleepDur} jam` : '-'}
                    </td>
                    <td class="py-3 px-3 whitespace-nowrap ${waterOk ? 'text-sky-400 font-semibold' : 'text-zinc-400'}">
                        ${dayWater > 0 ? `${dayWater} ml` : '-'}
                    </td>
                    <td class="py-3 px-3 text-right whitespace-nowrap">${statusBadge}</td>
                </tr>
            `);
        });

        tableRowsHtml = recordedRows.length > 0
            ? recordedRows.join('')
            : `<tr><td colspan="5" class="py-8 text-center text-sm text-zinc-500">Belum ada rekapan yang ditambahkan pada periode ${periodLabelText}.</td></tr>`;

        // Data grafik kronologis
        days.forEach(date => {
            labels.push(isWeekly ? formatShortDayID(date) : date.slice(8) + '/' + date.slice(5, 7));
            const dayGyms = appData.gym.filter(g => g.date === date);
            if (dayGyms.length > 0) gymDaysCount++;
            totalGymExercises += dayGyms.length;

            if (appData.restDays.some(r => r.date === date)) restDaysCount++;

            const daySleep = appData.sleep.find(s => s.date === date);
            sleepDataArr.push(daySleep ? daySleep.duration : 0);
            waterDataArr.push(appData.water[date] || 0);
        });
    } else {
        // PERIODE TAHUNAN
        const year = new Date().getFullYear();
        const months = getCurrentYearMonths();
        gymTargetThreshold = 144;
        periodLabelText = `tahun ${year}`;

        document.getElementById('weekly-range-label').textContent = `Rekapitulasi Tahun ${year} (Januari — Desember)`;
        document.getElementById('sleep-chart-title').textContent = `Rata-rata Jam Tidur per Bulan (${year})`;
        document.getElementById('water-chart-title').textContent = `Rata-rata Minum Air per Bulan (${year})`;
        document.getElementById('eval-table-title').textContent = `Tabel Rekap Bulanan (${year})`;
        document.getElementById('eval-table-col1').textContent = 'Bulan';

        const rows = [];
        months.forEach(m => {
            labels.push(m.label);

            const monthGyms = appData.gym.filter(g => g.date && g.date.startsWith(m.key));
            const uniqueGymDays = new Set(monthGyms.map(g => g.date)).size;
            gymDaysCount += uniqueGymDays;
            totalGymExercises += monthGyms.length;

            const monthRests = appData.restDays.filter(r => r.date && r.date.startsWith(m.key));
            restDaysCount += monthRests.length;

            const monthSleeps = appData.sleep.filter(s => s.date && s.date.startsWith(m.key));
            const avgMonthSleep = monthSleeps.length > 0
                ? parseFloat((monthSleeps.reduce((sum, s) => sum + s.duration, 0) / monthSleeps.length).toFixed(1))
                : 0;
            sleepDataArr.push(avgMonthSleep);

            const monthWaterEntries = Object.entries(appData.water).filter(([d, val]) => d.startsWith(m.key) && val > 0);
            const avgMonthWater = monthWaterEntries.length > 0
                ? Math.round(monthWaterEntries.reduce((sum, [, val]) => sum + val, 0) / monthWaterEntries.length)
                : 0;
            waterDataArr.push(avgMonthWater);

            if (uniqueGymDays === 0 && monthRests.length === 0 && avgMonthSleep === 0 && avgMonthWater === 0) {
                return;
            }

            let monthActivityCell = '';
            if (uniqueGymDays > 0 && monthRests.length > 0) {
                monthActivityCell = `<span class="text-lime-400 font-medium">${uniqueGymDays} hr gym</span> <span class="text-xs text-zinc-500">(${monthGyms.length} gerak)</span> • <span class="text-amber-400 font-medium">${monthRests.length} rest day</span>`;
            } else if (uniqueGymDays > 0) {
                monthActivityCell = `<span class="text-lime-400 font-medium">${uniqueGymDays} hari gym</span> <span class="text-xs text-zinc-500">(${monthGyms.length} gerak)</span>`;
            } else if (monthRests.length > 0) {
                monthActivityCell = `<span class="text-amber-400 font-medium">${monthRests.length} rest day</span>`;
            } else {
                monthActivityCell = `<span class="text-zinc-600">-</span>`;
            }

            const sleepOk = avgMonthSleep >= 7;
            const waterOk = avgMonthWater >= appData.waterTarget;
            const statusBadge = (sleepOk && waterOk)
                ? `<span class="px-2.5 py-1 rounded-full bg-lime-400/15 text-lime-300 text-xs font-semibold">Optimal</span>`
                : `<span class="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 text-xs font-semibold">Cukup</span>`;

            rows.push(`
                <tr class="hover:bg-zinc-800/40 transition-colors">
                    <td class="py-3 px-3 font-medium text-white whitespace-nowrap">${m.fullLabel}</td>
                    <td class="py-3 px-3 text-zinc-300">${monthActivityCell}</td>
                    <td class="py-3 px-3 whitespace-nowrap ${sleepOk ? 'text-violet-400 font-semibold' : 'text-zinc-400'}">
                        ${avgMonthSleep > 0 ? `${avgMonthSleep} jam/mlm` : '-'}
                    </td>
                    <td class="py-3 px-3 whitespace-nowrap ${waterOk ? 'text-sky-400 font-semibold' : 'text-zinc-400'}">
                        ${avgMonthWater > 0 ? `${avgMonthWater} ml/hr` : '-'}
                    </td>
                    <td class="py-3 px-3 text-right whitespace-nowrap">${statusBadge}</td>
                </tr>
            `);
        });

        tableRowsHtml = rows.length > 0
            ? rows.join('')
            : `<tr><td colspan="5" class="py-8 text-center text-sm text-zinc-500">Belum ada rekapan yang ditambahkan pada tahun ${year}.</td></tr>`;
    }

    document.getElementById('weekly-table-body').innerHTML = tableRowsHtml;

    // Hitung rata-rata periode
    const recordedSleep = sleepDataArr.filter(h => h > 0);
    const avgSleep = recordedSleep.length > 0
        ? (recordedSleep.reduce((a, b) => a + b, 0) / recordedSleep.length).toFixed(1)
        : '0.0';

    const recordedWater = waterDataArr.filter(w => w > 0);
    const avgWater = recordedWater.length > 0
        ? Math.round(recordedWater.reduce((a, b) => a + b, 0) / recordedWater.length)
        : 0;

    document.getElementById('weekly-gym-sessions').textContent = gymDaysCount;
    document.getElementById('weekly-gym-exercises').textContent = restDaysCount > 0
        ? `Total ${totalGymExercises} gerakan • ${restDaysCount} Rest Day`
        : `Total ${totalGymExercises} gerakan tercatat`;
    document.getElementById('weekly-avg-sleep').textContent = avgSleep;
    document.getElementById('weekly-avg-water').textContent = avgWater;

    // Catatan Evaluasi Otomatis
    const gymTargetMet = gymDaysCount >= gymTargetThreshold;
    const sleepTargetMet = parseFloat(avgSleep) >= 7.0;
    const waterTargetMet = avgWater >= appData.waterTarget;

    const evalNotes = [
        {
            title: 'Konsistensi Gym',
            met: gymTargetMet,
            status: gymTargetMet ? 'Tercapai' : 'Perlu Ditingkatkan',
            desc: gymTargetMet
                ? `Bagus! Kamu berlatih ${gymDaysCount} hari pada periode ${periodLabelText}. Pertahankan ritme ini.`
                : `Baru ${gymDaysCount} hari latihan pada periode ${periodLabelText} (target minimal ${gymTargetThreshold} sesi).`
        },
        {
            title: 'Kualitas Tidur (≥ 7 Jam)',
            met: sleepTargetMet,
            status: sleepTargetMet ? 'Tercapai' : 'Belum Tercapai',
            desc: sleepTargetMet
                ? `Rata-rata tidurmu ${avgSleep} jam/malam pada periode ${periodLabelText}. Sangat baik untuk pemulihan otot.`
                : `Rata-rata tidur baru ${avgSleep} jam/malam. Usahakan tidur minimal 7 jam agar pemulihan optimal.`
        },
        {
            title: `Target Air (${appData.waterTarget} ml)`,
            met: waterTargetMet,
            status: waterTargetMet ? 'Tercapai' : 'Belum Tercapai',
            desc: waterTargetMet
                ? `Hidrasi terjaga dengan rata-rata ${avgWater} ml/hari pada periode ${periodLabelText}.`
                : `Rata-rata baru ${avgWater} ml/hari. Tingkatkan konsumsi air secara bertahap setiap hari.`
        }
    ];

    document.getElementById('weekly-evaluation-notes').innerHTML = evalNotes.map(note => `
        <div class="p-4 rounded-xl border ${note.met ? 'bg-lime-400/10 border-lime-400/25' : 'bg-amber-500/10 border-amber-500/25'}">
            <div class="flex items-center justify-between mb-1.5">
                <span class="text-sm font-semibold text-white">${note.title}</span>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${note.met ? 'bg-lime-400/20 text-lime-300' : 'bg-amber-500/20 text-amber-300'}">${note.status}</span>
            </div>
            <p class="text-xs text-zinc-300 leading-relaxed">${note.desc}</p>
        </div>
    `).join('');

    renderCharts(labels, sleepDataArr, waterDataArr);
}

function renderCharts(labels, sleepData, waterData) {
    const sleepCtx = document.getElementById('sleepChart').getContext('2d');
    const waterCtx = document.getElementById('waterChart').getContext('2d');

    if (sleepChartInstance) sleepChartInstance.destroy();
    if (waterChartInstance) waterChartInstance.destroy();

    const commonOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false }
        },
        scales: {
            x: {
                ticks: { color: '#a1a1aa', font: { size: 11 } },
                grid: { color: 'rgba(161, 161, 170, 0.08)' }
            },
            y: {
                beginAtZero: true,
                ticks: { color: '#a1a1aa', font: { size: 11 } },
                grid: { color: 'rgba(161, 161, 170, 0.08)' }
            }
        }
    };

    sleepChartInstance = new Chart(sleepCtx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: 'Jam Tidur',
                data: sleepData,
                borderColor: '#a78bfa',
                backgroundColor: 'rgba(167, 139, 250, 0.16)',
                borderWidth: 2.5,
                pointBackgroundColor: '#a78bfa',
                pointRadius: 3.5,
                tension: 0.35,
                fill: true
            }]
        },
        options: commonOptions
    });

    waterChartInstance = new Chart(waterCtx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Minum Air (ml)',
                data: waterData,
                backgroundColor: 'rgba(56, 189, 248, 0.55)',
                borderColor: '#38bdf8',
                borderWidth: 1.5,
                borderRadius: 6
            }]
        },
        options: commonOptions
    });
}

// ==========================================
// 10. MODAL RESET
// ==========================================
function openResetModal() {
    const modal = document.getElementById('reset-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeResetModal() {
    const modal = document.getElementById('reset-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function confirmResetData() {
    localStorage.removeItem(STORAGE_KEY);
    appData = { gym: [], restDays: [], sleep: [], water: {}, waterTarget: 2500 };
    closeResetModal();
    switchTab('dashboard');
    showToast('Semua data telah direset.');
}

// ==========================================
// 10B. MENU RODA JAM (RADIAL CLOCK MENU)
// ==========================================
const RADIAL_ITEMS = [
    { tab: 'dashboard', label: 'Beranda', sub: 'Ringkasan hari ini' },
    { tab: 'gym', label: 'Progres Gym', sub: 'Catat latihan' },
    { tab: 'rest', label: 'Rest Day', sub: 'Pemulihan aktif' },
    { tab: 'sleep', label: 'Jam Tidur', sub: 'Pelacak tidur' },
    { tab: 'water', label: 'Minum Air', sub: 'Target hidrasi' },
    { tab: 'weekly', label: 'Evaluasi', sub: 'Grafik & rekap' }
];

let radialState = {
    isOpen: false,
    isHolding: false,
    startX: 0,
    startY: 0,
    hasDragged: false,
    selectedIndex: -1
};

function updateRadialSelection(index, angleDeg) {
    radialState.selectedIndex = index;
    const hand = document.getElementById('radial-clock-hand');
    const wedge = document.getElementById('radial-active-wedge');
    const titleEl = document.getElementById('radial-center-title');
    const subEl = document.getElementById('radial-center-sub');
    const items = document.querySelectorAll('.radial-item');

    items.forEach((el, idx) => {
        if (idx === index) {
            el.classList.add('is-selected');
        } else {
            el.classList.remove('is-selected');
        }
    });

    if (index >= 0 && RADIAL_ITEMS[index]) {
        const item = RADIAL_ITEMS[index];
        if (hand) {
            hand.style.opacity = '1';
            hand.style.transform = `rotate(${angleDeg}deg)`;
        }
        if (wedge) {
            wedge.style.opacity = '1';
            wedge.style.transform = `rotate(${index * 60}deg)`;
        }
        if (titleEl) titleEl.textContent = item.label;
        if (subEl) subEl.textContent = 'Lepas untuk buka';
    } else {
        if (hand) hand.style.opacity = '0';
        if (wedge) wedge.style.opacity = '0';
        if (titleEl) titleEl.textContent = 'Menu Jam';
        if (subEl) subEl.textContent = 'Arahkan jari';
    }
}

function openRadialMenu(startX, startY, fromHold) {
    const overlay = document.getElementById('radial-menu-overlay');
    if (!overlay) return;
    radialState.isOpen = true;
    radialState.isHolding = fromHold;
    radialState.startX = startX;
    radialState.startY = startY;
    radialState.hasDragged = false;
    updateRadialSelection(-1, 0);
    overlay.classList.add('is-open');
}

function closeRadialMenu() {
    const overlay = document.getElementById('radial-menu-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    radialState.isOpen = false;
    radialState.isHolding = false;
    radialState.hasDragged = false;
    radialState.selectedIndex = -1;
}

function initRadialClockMenu() {
    const triggerBtn = document.getElementById('radial-trigger-btn');
    const overlay = document.getElementById('radial-menu-overlay');
    if (!triggerBtn || !overlay) return;

    // Inisialisasi fitur geser posisi tombol jam
    initDraggableRadialTrigger();

    // Mulai tekan & tahan pada tombol jam
    triggerBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        openRadialMenu(e.clientX, e.clientY, true);
    });

    // Arahkan jari/kursor saat menahan
    window.addEventListener('pointermove', (e) => {
        if (!radialState.isOpen || !radialState.isHolding) return;
        const dx = e.clientX - radialState.startX;
        const dy = e.clientY - radialState.startY;
        const dist = Math.hypot(dx, dy);

        if (dist >= 22) {
            radialState.hasDragged = true;
            let angleDeg = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
            if (angleDeg < 0) angleDeg += 360;
            const sectorIndex = Math.floor(((angleDeg + 30) % 360) / 60);
            updateRadialSelection(sectorIndex, angleDeg);
        } else {
            updateRadialSelection(-1, 0);
        }
    });

    // Lepaskan jari/kursor untuk langsung membuka menu yang ditunjuk
    const handleRelease = () => {
        if (!radialState.isOpen || !radialState.isHolding) return;
        radialState.isHolding = false;

        if (radialState.hasDragged && radialState.selectedIndex >= 0) {
            const target = RADIAL_ITEMS[radialState.selectedIndex];
            closeRadialMenu();
            if (target) switchTab(target.tab);
        } else if (radialState.hasDragged) {
            closeRadialMenu();
        } else {
            const subEl = document.getElementById('radial-center-sub');
            if (subEl) subEl.textContent = 'Pilih menu';
        }
    };

    window.addEventListener('pointerup', handleRelease);
    window.addEventListener('pointercancel', () => {
        if (radialState.isOpen) closeRadialMenu();
    });

    // Klik langsung pada item (mode klik cepat)
    document.querySelectorAll('.radial-item').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const tab = btn.dataset.tab;
            closeRadialMenu();
            if (tab) switchTab(tab);
        });
    });

    // Klik area gelap di luar roda untuk menutup
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeRadialMenu();
    });
}

function initDraggableRadialTrigger() {
    const wrapper = document.getElementById('radial-trigger-wrapper');
    const handle = document.getElementById('radial-drag-handle');
    if (!wrapper || !handle) return;

    const POS_KEY = 'fittrack_radial_pos_v1';
    let isDragging = false;
    let offsetX = 0;
    let offsetY = 0;

    function applyPosition(left, top) {
        const rect = wrapper.getBoundingClientRect();
        const margin = 8;
        const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
        const maxTop = Math.max(margin, window.innerHeight - rect.height - margin);
        const clampedLeft = Math.min(Math.max(margin, left), maxLeft);
        const clampedTop = Math.min(Math.max(margin, top), maxTop);

        wrapper.style.left = `${clampedLeft}px`;
        wrapper.style.top = `${clampedTop}px`;
        wrapper.style.right = 'auto';
        wrapper.style.bottom = 'auto';
        wrapper.style.transform = 'none';
        return { left: clampedLeft, top: clampedTop };
    }

    // Muat posisi tersimpan jika ada
    try {
        const saved = localStorage.getItem(POS_KEY);
        if (saved) {
            const pos = JSON.parse(saved);
            if (typeof pos.left === 'number' && typeof pos.top === 'number') {
                applyPosition(pos.left, pos.top);
            }
        }
    } catch (err) {
        console.error('Gagal memuat posisi tombol jam:', err);
    }

    handle.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const rect = wrapper.getBoundingClientRect();
        isDragging = true;
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;
        wrapper.classList.add('is-dragging');
    });

    window.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        applyPosition(e.clientX - offsetX, e.clientY - offsetY);
    });

    const stopDragging = () => {
        if (!isDragging) return;
        isDragging = false;
        wrapper.classList.remove('is-dragging');
        const rect = wrapper.getBoundingClientRect();
        const finalPos = applyPosition(rect.left, rect.top);
        try {
            localStorage.setItem(POS_KEY, JSON.stringify(finalPos));
        } catch (err) {
            console.error('Gagal menyimpan posisi tombol jam:', err);
        }
    };

    window.addEventListener('pointerup', stopDragging);
    window.addEventListener('pointercancel', stopDragging);

    // Pastikan tombol tetap di dalam layar saat ukuran jendela berubah
    window.addEventListener('resize', () => {
        if (wrapper.style.left && wrapper.style.top) {
            applyPosition(parseFloat(wrapper.style.left), parseFloat(wrapper.style.top));
        }
    });
}

// ==========================================
// 11. EVENT LISTENERS & INISIALISASI
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
    loadData();
    initRadialClockMenu();
    const today = getTodayStr();

    document.getElementById('gym-date').value = today;
    document.getElementById('rest-date').value = today;
    document.getElementById('sleep-date').value = today;
    document.getElementById('water-date').value = today;

    // Submit Form Gym
    document.getElementById('gym-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const entry = {
            id: 'gym_' + Date.now(),
            date: document.getElementById('gym-date').value,
            split: document.getElementById('gym-split').value.trim(),
            exercise: document.getElementById('gym-exercise').value.trim(),
            weight: parseFloat(document.getElementById('gym-weight').value) || 0,
            sets: parseInt(document.getElementById('gym-sets').value, 10) || 1,
            reps: parseInt(document.getElementById('gym-reps').value, 10) || 1,
            notes: document.getElementById('gym-notes').value.trim()
        };

        if (!entry.split || !entry.exercise) return;
        appData.gym.unshift(entry);
        saveData();

        document.getElementById('gym-split').value = '';
        document.getElementById('gym-exercise').value = '';
        document.getElementById('gym-weight').value = '';
        document.getElementById('gym-sets').value = '';
        document.getElementById('gym-reps').value = '';
        document.getElementById('gym-notes').value = '';

        renderGymList();
        showToast('Progres gym berhasil disimpan!');
    });

    // Submit Form Rest Day
    document.getElementById('rest-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const date = document.getElementById('rest-date').value;
        const activity = document.getElementById('rest-activity').value.trim();
        const notes = document.getElementById('rest-notes').value.trim();

        if (!activity) return;

        appData.restDays = appData.restDays.filter(r => r.date !== date);
        appData.restDays.unshift({
            id: 'rest_' + Date.now(),
            date,
            activity,
            notes
        });
        saveData();

        document.getElementById('rest-activity').value = '';
        document.getElementById('rest-notes').value = '';

        renderRestList();
        showToast('Catatan Rest Day berhasil disimpan!');
    });

    // Submit Form Tidur
    document.getElementById('sleep-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const date = document.getElementById('sleep-date').value;
        const start = document.getElementById('sleep-start').value;
        const end = document.getElementById('sleep-end').value;
        const quality = document.getElementById('sleep-quality').value;
        const duration = calculateSleepDuration(start, end);

        appData.sleep = appData.sleep.filter(s => s.date !== date);
        appData.sleep.unshift({
            id: 'sleep_' + Date.now(),
            date,
            start,
            end,
            duration,
            quality
        });
        saveData();
        renderSleepList();
        showToast(`Catatan tidur ${duration} jam disimpan!`);
    });

    // Submit Form Air Manual
    document.getElementById('water-manual-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const input = document.getElementById('water-manual-input');
        const val = parseInt(input.value, 10);
        if (val > 0) {
            addWaterForSelectedDate(val);
            input.value = '';
        }
    });

    updateSleepDurationPreview();
    updateRealtimeClock();
    setInterval(updateRealtimeClock, 1000);
    switchTab('dashboard');
});