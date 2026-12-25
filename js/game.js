(function () {
  const SAVE_KEY = "burger_sim_career_v1";
  const { audio, data, renderer } = window.BurgerSim;

  const els = {
    startScreen: document.getElementById("startScreen"),
    kitchenShell: document.getElementById("kitchenShell"),
    btnStartMute: document.getElementById("btnStartMute"),
    introBurgerCanvas: document.getElementById("introBurgerCanvas"),
    btnStartCareer: document.getElementById("btnStartCareer"),
    btnStartSandbox: document.getElementById("btnStartSandbox"),
    continueRow: document.getElementById("continueRow"),
    btnContinueCareer: document.getElementById("btnContinueCareer"),
    btnResetCareer: document.getElementById("btnResetCareer"),
    hudModeLabel: document.getElementById("hudModeLabel"),
    hudTimer: document.getElementById("hudTimer"),
    hudMoney: document.getElementById("hudMoney"),
    hudRating: document.getElementById("hudRating"),
    hudCombo: document.getElementById("hudCombo"),
    btnMute: document.getElementById("btnMute"),
    btnHome: document.getElementById("btnHome"),
    btnFinishShift: document.getElementById("btnFinishShift"),
    kitchenNote: document.getElementById("kitchenNote"),
    ticketsRow: document.getElementById("ticketsRow"),
    mobileTabBar: document.getElementById("mobileTabBar"),
    stationsGrid: document.getElementById("stationsGrid"),
    dotGrill: document.getElementById("dotGrill"),
    dotSides: document.getElementById("dotSides"),
    warmPattyBadge: document.getElementById("warmPattyBadge"),
    grillCanvas: document.getElementById("grillCanvas"),
    grillControls: document.getElementById("grillControls"),
    fryBar: document.getElementById("fryBar"),
    fryStatus: document.getElementById("fryStatus"),
    btnFryAction: document.getElementById("btnFryAction"),
    sodaBar: document.getElementById("sodaBar"),
    sodaStatus: document.getElementById("sodaStatus"),
    btnPourCola: document.getElementById("btnPourCola"),
    btnPourLemon: document.getElementById("btnPourLemon"),
    btnStopSoda: document.getElementById("btnStopSoda"),
    burgerCanvas: document.getElementById("burgerCanvas"),
    trayFryPill: document.getElementById("trayFryPill"),
    trayDrinkPill: document.getElementById("trayDrinkPill"),
    btnUndoLayer: document.getElementById("btnUndoLayer"),
    btnTrashTray: document.getElementById("btnTrashTray"),
    ingredientsGrid: document.getElementById("ingredientsGrid"),
    btnServe: document.getElementById("btnServe"),
    modalBackdrop: document.getElementById("modalBackdrop"),
    modalWindow: document.getElementById("modalWindow")
  };

  let career = null;
  let shift = null;
  let rafId = null;
  let introRafId = null;
  let tick = 0;
  let lastTs = 0;

  function createCareer() {
    return {
      day: 1,
      money: 0,
      upgrades: [],
      unlockedIngredients: data.INGREDIENTS.filter((i) => i.unlockedByDefault).map((i) => i.id)
    };
  }

  function loadCareer() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.day !== "number") return null;
      return { ...createCareer(), ...parsed };
    } catch (e) {
      return null;
    }
  }

  function saveCareer() {
    if (!career || !shift || shift.sandbox) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(career));
    } catch (e) {
      // ignore storage errors
    }
  }

  function createShiftState(sandbox = false) {
    const unlockedIngs = sandbox
      ? data.INGREDIENTS.map((i) => i.id)
      : career.unlockedIngredients.slice();

    const orders = [
      data.generateOrder(sandbox ? 3 : career.day, unlockedIngs),
      data.generateOrder(sandbox ? 3 : career.day, unlockedIngs),
      data.generateOrder(sandbox ? 3 : career.day, unlockedIngs)
    ];

    return {
      active: true,
      sandbox,
      timeLeft: sandbox ? 9999 : 120,
      dayEarned: 0,
      wasteCost: 0,
      servedCount: 0,
      perfectCount: 0,
      ratingSum: 5.0,
      ratingCount: 1,
      combo: 0,
      warmPatties: 0,
      grill: [
        { hasPatty: false, face: 0, sideA: 0, sideB: 0, alertedBurn: false },
        { hasPatty: false, face: 0, sideA: 0, sideB: 0, alertedBurn: false },
        { hasPatty: false, face: 0, sideA: 0, sideB: 0, alertedBurn: false }
      ],
      fryer: { running: false, progress: 0 },
      soda: { running: false, kind: null, progress: 0 },
      tray: {
        stack: [],
        fries: false,
        drink: null
      },
      orders,
      selectedOrderUid: orders[0].uid,
      unlockedIngs
    };
  }

  function updateMuteButtons() {
    const txt = audio.muted ? "🔇 音效關" : "🔊 音效開";
    els.btnStartMute.textContent = txt;
    els.btnMute.textContent = txt;
  }

  function setNote(msg) {
    els.kitchenNote.textContent = msg;
  }

  function fmtTime(sec) {
    if (shift && shift.sandbox) return "∞ 練習";
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  function renderTickets() {
    if (!shift) return;
    els.ticketsRow.innerHTML = shift.orders.map((ord, idx) => {
      const active = ord.uid === shift.selectedOrderUid;
      const pct = Math.max(0, Math.round((ord.patience / ord.maxPatience) * 100));
      const low = pct <= 30;
      const sides = [];
      if (ord.wantFries) sides.push("🍟 黃金薯條");
      if (ord.wantDrink === "cola") sides.push("🥤 可樂");
      if (ord.wantDrink === "lemon") sides.push("🍋 檸檬汽水");

      return `
        <div class="ticket-card ${active ? "active" : ""}" data-oid="${ord.uid}">
          <div class="ticket-top">
            <span>#${idx + 1} ${ord.customerName}</span>
            <span style="color:#b85814;">$${ord.price}</span>
          </div>
          <div style="font-weight:900;font-size:0.9rem;">${ord.title}</div>
          <div class="ticket-layers">
            ${ord.layers.map((lid) => {
              const ing = data.INGREDIENT_MAP[lid];
              return `<span class="layer-tag">${ing.emoji}${ing.name}</span>`;
            }).join("")}
          </div>
          <div class="ticket-sides">
            ${sides.length > 0 ? `附餐：${sides.join(" + ")}` : "單點漢堡"}
          </div>
          <div class="ticket-pat"><div class="ticket-pat-fill ${low ? "low" : ""}" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join("");

    els.ticketsRow.querySelectorAll(".ticket-card").forEach((el) => {
      el.addEventListener("click", () => {
        shift.selectedOrderUid = el.dataset.oid;
        audio.stack();
        renderTickets();
      });
    });
  }

  function renderGrillControls() {
    els.warmPattyBadge.textContent = `保溫盤熟肉：${shift.warmPatties} 塊`;
    els.grillControls.innerHTML = shift.grill.map((slot, idx) => {
      if (!slot.hasPatty) {
        return `
          <div class="grill-slot-ui">
            <strong>烤位 ${idx + 1}：空置</strong>
            <div style="color:var(--muted);font-size:0.72rem;">點擊下方放入生肉排</div>
            <button class="diner-btn btn-sm btn-primary grill-put-btn" data-gidx="${idx}">🥩 放生肉排</button>
          </div>
        `;
      }
      const isBurnt = slot.sideA >= 1.18 || slot.sideB >= 1.18;
      const bothReady = !isBurnt && slot.sideA >= 0.78 && slot.sideB >= 0.78;
      const pA = Math.min(100, Math.round(slot.sideA * 100));
      const pB = Math.min(100, Math.round(slot.sideB * 100));
      return `
        <div class="grill-slot-ui">
          <div style="display:flex;justify-content:space-between;font-weight:800;">
            <span>烤位 ${idx + 1} (${slot.face === 0 ? "煎A面" : "煎B面"})</span>
            <span>${isBurnt ? "焦黑" : (bothReady ? "熟透" : "加熱")}</span>
          </div>
          <div>A面 ${pA}%</div>
          <div class="cook-meter"><div class="cook-fill" style="width:${pA}%;background:${slot.sideA >= 1.18 ? "#332929" : (slot.sideA >= 0.78 ? "#3ca367" : "#ef7d45")};"></div></div>
          <div>B面 ${pB}%</div>
          <div class="cook-meter"><div class="cook-fill" style="width:${pB}%;background:${slot.sideB >= 1.18 ? "#332929" : (slot.sideB >= 0.78 ? "#3ca367" : "#ef7d45")};"></div></div>
          <div style="display:flex;gap:4px;margin-top:2px;">
            <button class="diner-btn btn-sm grill-flip-btn" data-gidx="${idx}" ${isBurnt ? "disabled" : ""}>🔄 翻面</button>
            ${isBurnt
              ? `<button class="diner-btn btn-sm btn-danger grill-trash-btn" data-gidx="${idx}">🗑️ 丟掉</button>`
              : `<button class="diner-btn btn-sm btn-gold grill-take-btn" data-gidx="${idx}" ${bothReady ? "" : "disabled"}>🍳 起鍋</button>`}
          </div>
        </div>
      `;
    }).join("");

    els.grillControls.querySelectorAll(".grill-put-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = shift.grill[Number(btn.dataset.gidx)];
        if (s.hasPatty) return;
        s.hasPatty = true;
        s.face = 0;
        s.sideA = 0;
        s.sideB = 0;
        s.alertedBurn = false;
        audio.sizzle();
        setNote("🔥 生肉排滋滋作響！單面到 78% 以上記得翻面喔！");
        renderGrillControls();
      });
    });

    els.grillControls.querySelectorAll(".grill-flip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = shift.grill[Number(btn.dataset.gidx)];
        if (!s.hasPatty) return;
        s.face = s.face === 0 ? 1 : 0;
        audio.flip();
        renderGrillControls();
      });
    });

    els.grillControls.querySelectorAll(".grill-take-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = shift.grill[Number(btn.dataset.gidx)];
        if (!s.hasPatty || s.sideA < 0.78 || s.sideB < 0.78 || s.sideA >= 1.18 || s.sideB >= 1.18) return;
        s.hasPatty = false;
        shift.warmPatties += 1;
        audio.stack();
        setNote(`🥩 完美多汁熟肉排起鍋！目前保溫盤共有 ${shift.warmPatties} 塊。`);
        renderGrillControls();
      });
    });

    els.grillControls.querySelectorAll(".grill-trash-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = shift.grill[Number(btn.dataset.gidx)];
        s.hasPatty = false;
        shift.wasteCost += 10;
        if (!shift.sandbox) career.money = Math.max(0, career.money - 10);
        audio.burnAlert();
        setNote("🗑️ 丟棄烤焦肉排（食材浪費 -$10）。");
        renderHud();
        renderGrillControls();
      });
    });
  }

  function renderIngredientsButtons() {
    els.ingredientsGrid.innerHTML = data.INGREDIENTS
      .filter((i) => shift.unlockedIngs.includes(i.id))
      .map((ing) => `
        <button class="diner-btn ing-btn" data-ing="${ing.id}">
          <span class="ing-emoji">${ing.emoji}</span>
          <span>${ing.name}</span>
        </button>
      `).join("");

    els.ingredientsGrid.querySelectorAll(".ing-btn").forEach((btn) => {
      btn.addEventListener("click", () => addIngredientLayer(btn.dataset.ing));
    });
  }

  function renderTrayExtras() {
    els.trayFryPill.className = `extra-pill ${shift.tray.fries ? "ready" : ""}`;
    els.trayFryPill.textContent = shift.tray.fries ? "🍟 薯條：黃金酥脆 ✅" : "🍟 薯條：未放置";

    els.trayDrinkPill.className = `extra-pill ${shift.tray.drink ? "ready" : ""}`;
    const dLabel = shift.tray.drink === "cola" ? "🥤 冰可樂 ✅" : (shift.tray.drink === "lemon" ? "🍋 檸檬汽水 ✅" : "🥤 飲料：未放置");
    els.trayDrinkPill.textContent = dLabel;
  }

  function renderHud() {
    if (!shift) return;
    els.hudModeLabel.textContent = shift.sandbox ? "自由料理練習場" : `營業第 ${career.day} 天`;
    els.hudTimer.textContent = fmtTime(shift.timeLeft);
    els.hudMoney.textContent = `$${(shift.sandbox ? shift.dayEarned : career.money).toLocaleString()}`;
    const avg = (shift.ratingSum / Math.max(1, shift.ratingCount)).toFixed(1);
    els.hudRating.textContent = `${avg} ★`;
    els.hudCombo.textContent = `x${shift.combo}`;

    // Mobile tab alert badges
    if (els.dotGrill && els.dotSides) {
      let grillAlert = null;
      let grillReady = false;
      shift.grill.forEach((s) => {
        if (!s.hasPatty) return;
        const burnt = s.sideA >= 1.18 || s.sideB >= 1.18;
        const ready = !burnt && s.sideA >= 0.78 && s.sideB >= 0.78;
        const needFlip = !burnt && !ready && ((s.face === 0 && s.sideA >= 0.78) || (s.face === 1 && s.sideB >= 0.78));
        if (burnt || needFlip) grillAlert = "!";
        if (ready) grillReady = true;
      });
      if (grillAlert) {
        els.dotGrill.textContent = "!";
        els.dotGrill.className = "tab-dot";
      } else if (grillReady) {
        els.dotGrill.textContent = "✓";
        els.dotGrill.className = "tab-dot ready";
      } else {
        els.dotGrill.className = "tab-dot hidden";
      }

      const fryReady = shift.fryer.running && shift.fryer.progress >= 0.65;
      const sodaReady = shift.soda.running && shift.soda.progress >= 0.72;
      if (fryReady || sodaReady) {
        els.dotSides.textContent = "✓";
        els.dotSides.className = "tab-dot ready";
      } else {
        els.dotSides.className = "tab-dot hidden";
      }
    }
  }

  function addIngredientLayer(ingId) {
    if (!shift || !shift.active) return;
    if (shift.tray.stack.length >= 10) {
      audio.burnAlert();
      setNote("🍔 漢堡疊太高快倒囉！（最多 10 層）");
      return;
    }
    if (ingId === "patty") {
      if (shift.warmPatties <= 0) {
        audio.burnAlert();
        setNote("⚠️ 保溫盤沒有熟肉排了！請先到左側鐵板把肉排兩面煎熟起鍋！");
        return;
      }
      shift.warmPatties -= 1;
      renderGrillControls();
    }
    shift.tray.stack.push(ingId);
    audio.stack();
    setNote(`放上了「${data.INGREDIENT_MAP[ingId].name}」！`);
  }

  function undoTopLayer() {
    if (!shift || shift.tray.stack.length === 0) return;
    const removed = shift.tray.stack.pop();
    if (removed === "patty") {
      shift.warmPatties += 1;
      renderGrillControls();
    }
    audio.stack();
  }

  function trashTray() {
    if (!shift) return;
    // Return unused cooked patties only if user didn't waste; actually trashing tray discards layers cleanly
    shift.tray.stack.forEach((id) => {
      if (id === "patty") shift.warmPatties += 1;
    });
    shift.tray.stack = [];
    shift.tray.fries = false;
    shift.tray.drink = null;
    audio.flip();
    renderGrillControls();
    renderTrayExtras();
    setNote("🗑️ 已清空托盤重新組裝！");
  }

  function serveOrder() {
    if (!shift || !shift.active) return;
    const ordIdx = shift.orders.findIndex((o) => o.uid === shift.selectedOrderUid);
    const order = ordIdx >= 0 ? shift.orders[ordIdx] : shift.orders[0];
    if (!order) return;

    if (shift.tray.stack.length === 0) {
      audio.burnAlert();
      setNote("⚠️ 托盤還是空的！請先堆疊漢堡再出餐！");
      return;
    }

    // Evaluate accuracy
    const target = order.layers;
    const built = shift.tray.stack;
    let exactLayers = target.length === built.length && target.every((id, i) => built[i] === id);
    const friesOk = !order.wantFries || shift.tray.fries;
    const drinkOk = !order.wantDrink || shift.tray.drink === order.wantDrink;

    let stars = 5;
    if (!exactLayers) {
      // Compute partial overlap
      const missing = target.filter((id) => !built.includes(id)).length;
      const diffLen = Math.abs(target.length - built.length);
      stars -= Math.min(3, 1 + missing + (diffLen > 0 ? 1 : 0));
    }
    if (!friesOk) stars -= 1;
    if (!drinkOk) stars -= 1;
    stars = Math.max(1, stars);

    const hasTipJar = !shift.sandbox && career.upgrades.includes("tip_jar");
    let earned = Math.round(order.price * (stars / 5));
    if (stars === 5) {
      shift.combo += 1;
      shift.perfectCount += 1;
      const comboTip = Math.min(40, shift.combo * 5);
      earned += comboTip + (hasTipJar ? Math.round(order.price * 0.3) : 0);
      audio.bell();
      setNote(`🌟 完美出餐！${order.customerName} 給了 5★ 好評（+$${earned}）！`);
    } else {
      shift.combo = 0;
      audio.stack();
      setNote(`🍽️ 送出餐點給 ${order.customerName}（評價 ${stars}★，獲得 $${earned}，部分配方或附餐不符）`);
    }

    shift.servedCount += 1;
    shift.dayEarned += earned;
    shift.ratingSum += stars;
    shift.ratingCount += 1;
    if (!shift.sandbox) {
      career.money += earned;
      saveCareer();
    }

    // Reset tray & spawn replacement customer
    shift.tray.stack = [];
    shift.tray.fries = false;
    shift.tray.drink = null;
    const replacement = data.generateOrder(shift.sandbox ? 3 : career.day, shift.unlockedIngs);
    shift.orders.splice(ordIdx, 1, replacement);
    shift.selectedOrderUid = shift.orders[0].uid;

    renderHud();
    renderTickets();
    renderTrayExtras();
  }

  function finishShift() {
    if (!shift || !shift.active) return;
    shift.active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    if (shift.sandbox) {
      returnToLobby();
      return;
    }

    audio.bell();
    saveCareer();
    renderEndOfDayShop();
  }

  function renderEndOfDayShop() {
    const avgStar = (shift.ratingSum / Math.max(1, shift.ratingCount)).toFixed(1);
    const lockedIngs = data.INGREDIENTS.filter((i) => !career.unlockedIngredients.includes(i.id));

    els.modalWindow.innerHTML = `
      <h2 style="margin:0 0 6px;">🌙 第 ${career.day} 天營業結束！</h2>
      <div class="report-grid">
        <div class="r-box"><span>今日出餐</span><strong>${shift.servedCount} 份</strong></div>
        <div class="r-box"><span>今日營收</span><strong style="color:var(--green);">+$${shift.dayEarned}</strong></div>
        <div class="r-box"><span>今日平均評價</span><strong style="color:var(--mustard);">${avgStar} ★</strong></div>
        <div class="r-box"><span>店鋪總金幣</span><strong>$${career.money}</strong></div>
      </div>

      <h3 style="margin:12px 0 6px;font-size:0.96rem;">🛠️ 廚房設備升級</h3>
      <div class="shop-grid">
        ${data.UPGRADES.map((u) => {
          const owned = career.upgrades.includes(u.id);
          return `
            <div class="shop-card ${owned ? "owned" : ""}">
              <div>
                <strong>${u.emoji} ${u.name}</strong>
                <div style="font-size:0.76rem;color:var(--muted);margin-top:3px;">${u.desc}</div>
              </div>
              <button class="diner-btn btn-sm ${owned ? "" : "btn-gold"} buy-up-btn" data-uid="${u.id}" ${owned || career.money < u.cost ? "disabled" : ""}>
                ${owned ? "✅ 已安裝" : `升級 ($${u.cost})`}
              </button>
            </div>
          `;
        }).join("")}
      </div>

      ${lockedIngs.length > 0 ? `
        <h3 style="margin:12px 0 6px;font-size:0.96rem;">🥓 解鎖全新豪華食材</h3>
        <div class="shop-grid">
          ${lockedIngs.map((ing) => `
            <div class="shop-card">
              <div>
                <strong>${ing.emoji} ${ing.name}</strong>
                <div style="font-size:0.76rem;color:var(--muted);">解鎖後客人點單可加料賺更高售價！</div>
              </div>
              <button class="diner-btn btn-sm btn-primary buy-ing-btn" data-iid="${ing.id}" ${career.money < ing.unlockCost ? "disabled" : ""}>
                進貨解鎖 ($${ing.unlockCost})
              </button>
            </div>
          `).join("")}
        </div>
      ` : ""}

      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:16px;">
        <button class="diner-btn" id="btnShopLobby">🏠 返回大廳</button>
        <button class="diner-btn btn-primary" id="btnNextDay">☀️ 開啟第 ${career.day + 1} 天營業 →</button>
      </div>
    `;
    els.modalBackdrop.classList.remove("hidden");

    els.modalWindow.querySelectorAll(".buy-up-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const u = data.UPGRADES.find((x) => x.id === btn.dataset.uid);
        if (!u || career.upgrades.includes(u.id) || career.money < u.cost) return;
        career.money -= u.cost;
        career.upgrades.push(u.id);
        audio.upgrade();
        saveCareer();
        renderEndOfDayShop();
      });
    });

    els.modalWindow.querySelectorAll(".buy-ing-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ing = data.INGREDIENT_MAP[btn.dataset.iid];
        if (!ing || career.unlockedIngredients.includes(ing.id) || career.money < ing.unlockCost) return;
        career.money -= ing.unlockCost;
        career.unlockedIngredients.push(ing.id);
        audio.upgrade();
        saveCareer();
        renderEndOfDayShop();
      });
    });

    document.getElementById("btnShopLobby").addEventListener("click", () => {
      career.day += 1;
      saveCareer();
      els.modalBackdrop.classList.add("hidden");
      returnToLobby();
    });

    document.getElementById("btnNextDay").addEventListener("click", () => {
      career.day += 1;
      saveCareer();
      els.modalBackdrop.classList.add("hidden");
      startShift(false);
    });
  }

  function updateSimulation(dt) {
    if (!shift || !shift.active) return;

    // Timer
    if (!shift.sandbox) {
      shift.timeLeft -= dt;
      if (shift.timeLeft <= 0) {
        shift.timeLeft = 0;
        finishShift();
        return;
      }
    }

    // Grill cooking
    const hasTurboGrill = !shift.sandbox && career.upgrades.includes("turbo_grill");
    const hasBurnGuard = !shift.sandbox && career.upgrades.includes("burn_guard");
    const baseCookSpeed = hasTurboGrill ? 0.145 : 0.105; // ~7-9s per side
    let grillUiNeedsRefresh = false;

    shift.grill.forEach((slot) => {
      if (!slot.hasPatty) return;
      const activeKey = slot.face === 0 ? "sideA" : "sideB";
      const cur = slot[activeKey];
      const speed = cur >= 0.78 && hasBurnGuard ? baseCookSpeed * 0.5 : baseCookSpeed;
      const prev = cur;
      slot[activeKey] += speed * dt;

      // Refresh DOM controls periodically or when crossing thresholds
      if (Math.floor(prev * 20) !== Math.floor(slot[activeKey] * 20)) {
        grillUiNeedsRefresh = true;
      }
      if (!slot.alertedBurn && (slot.sideA >= 1.18 || slot.sideB >= 1.18)) {
        slot.alertedBurn = true;
        audio.burnAlert();
        setNote("⚠️ 糟糕！鐵板上有肉排烤焦冒黑煙了！");
      }
    });

    if (grillUiNeedsRefresh) {
      renderGrillControls();
    }

    // Fryer progress
    if (shift.fryer.running) {
      const turboFry = !shift.sandbox && career.upgrades.includes("turbo_fryer");
      shift.fryer.progress += (turboFry ? 0.24 : 0.17) * dt;
      const pct = Math.min(100, shift.fryer.progress * 100);
      els.fryBar.style.width = `${pct}%`;
      if (shift.fryer.progress >= 0.65 && shift.fryer.progress <= 0.87) {
        els.fryStatus.textContent = "✨ 黃金酥脆區間！快點撈起！";
      } else if (shift.fryer.progress > 0.87 && shift.fryer.progress < 1.05) {
        els.fryStatus.textContent = "⚠️ 顏色太深了！趕快撈起！";
      } else if (shift.fryer.progress >= 1.05) {
        shift.fryer.running = false;
        shift.fryer.progress = 0;
        els.fryBar.style.width = "0%";
        els.fryStatus.textContent = "💀 薯條炸焦報廢了！可重新下鍋";
        els.btnFryAction.textContent = "🔥 下鍋油炸";
        audio.burnAlert();
      }
    }

    // Soda dispenser progress
    if (shift.soda.running) {
      shift.soda.progress += 0.36 * dt;
      const pct = Math.min(100, shift.soda.progress * 100);
      els.sodaBar.style.width = `${pct}%`;
      if (shift.soda.progress >= 0.72 && shift.soda.progress <= 0.92) {
        els.sodaStatus.textContent = "✨ 剛好八分滿！快按停止裝杯！";
      } else if (shift.soda.progress >= 1.02) {
        shift.soda.running = false;
        shift.soda.progress = 0;
        els.sodaBar.style.width = "0%";
        els.sodaStatus.textContent = "💦 汽水滿溢出來了！請重新裝杯";
        els.btnStopSoda.disabled = true;
        els.btnPourCola.disabled = false;
        els.btnPourLemon.disabled = false;
        audio.burnAlert();
      }
    }

    // Customer patience
    if (!shift.sandbox) {
      let patChanged = false;
      shift.orders.forEach((ord, idx) => {
        const prevFloor = Math.floor(ord.patience);
        ord.patience -= dt;
        if (Math.floor(ord.patience) !== prevFloor) patChanged = true;
        if (ord.patience <= 0) {
          audio.burnAlert();
          shift.combo = 0;
          shift.ratingSum += 1;
          shift.ratingCount += 1;
          setNote(`💢 ${ord.customerName} 等太久氣呼呼離開了！（評價下降）`);
          shift.orders[idx] = data.generateOrder(career.day, shift.unlockedIngs);
          if (!shift.orders.some((o) => o.uid === shift.selectedOrderUid)) {
            shift.selectedOrderUid = shift.orders[0].uid;
          }
          patChanged = true;
        }
      });
      if (patChanged) renderTickets();
    }

    renderHud();
  }

  function mainLoop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    tick++;

    updateSimulation(dt);
    if (shift) {
      renderer.drawGrill(els.grillCanvas, shift.grill, tick);
      renderer.drawBurgerScene(els.burgerCanvas, shift.tray.stack, data.INGREDIENT_MAP, shift.tray, tick);
    }

    if (shift && shift.active) {
      rafId = requestAnimationFrame(mainLoop);
    }
  }

  function startShift(sandbox) {
    if (introRafId) {
      cancelAnimationFrame(introRafId);
      introRafId = null;
    }
    els.startScreen.classList.add("hidden");
    els.kitchenShell.classList.remove("hidden");

    if (!career) career = loadCareer() || createCareer();
    shift = createShiftState(sandbox);

    els.fryBar.style.width = "0%";
    els.fryStatus.textContent = "待機中（可下鍋）";
    els.btnFryAction.textContent = "🔥 下鍋油炸";
    els.sodaBar.style.width = "0%";
    els.sodaStatus.textContent = "選好飲料按下裝杯";
    els.btnStopSoda.disabled = true;
    els.btnPourCola.disabled = false;
    els.btnPourLemon.disabled = false;
    els.btnFinishShift.textContent = sandbox ? "🚪 結束練習" : "🌙 提前打烊";

    renderHud();
    renderTickets();
    renderGrillControls();
    renderIngredientsButtons();
    renderTrayExtras();

    lastTs = 0;
    if (!rafId) rafId = requestAnimationFrame(mainLoop);
  }

  function returnToLobby() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    shift = null;
    els.kitchenShell.classList.add("hidden");
    els.startScreen.classList.remove("hidden");

    const saved = loadCareer();
    if (saved) {
      career = saved;
      els.continueRow.classList.remove("hidden");
      els.btnContinueCareer.textContent = `▶ 繼續營業（第 ${saved.day} 天 · $${saved.money}）`;
    } else {
      els.continueRow.classList.add("hidden");
    }

    const sampleStack = ["bun_bottom", "patty", "cheese", "bacon", "patty", "cheese", "lettuce", "tomato", "bun_top"];
    const introLoop = () => {
      tick++;
      renderer.drawBurgerScene(els.introBurgerCanvas, sampleStack, data.INGREDIENT_MAP, { fries: true, drink: "cola" }, tick);
      introRafId = requestAnimationFrame(introLoop);
    };
    if (!introRafId) introRafId = requestAnimationFrame(introLoop);
  }

  // Side Fryer & Soda Handlers
  els.btnFryAction.addEventListener("click", () => {
    if (!shift) return;
    if (!shift.fryer.running) {
      shift.fryer.running = true;
      shift.fryer.progress = 0;
      els.btnFryAction.textContent = "🍟 撈起起鍋";
      els.fryStatus.textContent = "油炸中…等指針進入綠色區間！";
      audio.fryDrop();
    } else {
      const p = shift.fryer.progress;
      shift.fryer.running = false;
      shift.fryer.progress = 0;
      els.fryBar.style.width = "0%";
      els.btnFryAction.textContent = "🔥 下鍋油炸";
      if (p >= 0.65 && p <= 0.92) {
        shift.tray.fries = true;
        audio.bell();
        els.fryStatus.textContent = "✅ 黃金薯條已放到托盤！";
        renderTrayExtras();
      } else {
        audio.burnAlert();
        els.fryStatus.textContent = p < 0.65 ? "😅 還沒熟透！請重新下鍋" : "💀 炸焦了！";
      }
    }
  });

  function startSoda(kind) {
    if (!shift || shift.soda.running) return;
    shift.soda.running = true;
    shift.soda.kind = kind;
    shift.soda.progress = 0;
    els.sodaBar.style.background = kind === "cola" ? "#4d2817" : "#f2d64b";
    els.sodaStatus.textContent = `正在裝${kind === "cola" ? "冰可樂" : "檸檬汽水"}…`;
    els.btnPourCola.disabled = true;
    els.btnPourLemon.disabled = true;
    els.btnStopSoda.disabled = false;
    audio.fizz();
  }

  els.btnPourCola.addEventListener("click", () => startSoda("cola"));
  els.btnPourLemon.addEventListener("click", () => startSoda("lemon"));

  els.btnStopSoda.addEventListener("click", () => {
    if (!shift || !shift.soda.running) return;
    const p = shift.soda.progress;
    const kind = shift.soda.kind;
    shift.soda.running = false;
    shift.soda.progress = 0;
    els.sodaBar.style.width = "0%";
    els.btnStopSoda.disabled = true;
    els.btnPourCola.disabled = false;
    els.btnPourLemon.disabled = false;

    if (p >= 0.68 && p <= 0.98) {
      shift.tray.drink = kind;
      audio.bell();
      els.sodaStatus.textContent = `✅ ${kind === "cola" ? "冰可樂" : "檸檬汽水"}已放到托盤！`;
      renderTrayExtras();
    } else {
      audio.burnAlert();
      els.sodaStatus.textContent = "😅 杯子還沒裝滿喔，請再裝一次！";
    }
  });

  // Main buttons
  els.btnStartCareer.addEventListener("click", () => {
    career = createCareer();
    audio.bell();
    startShift(false);
  });
  els.btnStartSandbox.addEventListener("click", () => {
    audio.bell();
    startShift(true);
  });
  els.btnContinueCareer.addEventListener("click", () => {
    career = loadCareer() || createCareer();
    audio.bell();
    startShift(false);
  });
  els.btnResetCareer.addEventListener("click", () => {
    localStorage.removeItem(SAVE_KEY);
    els.continueRow.classList.add("hidden");
    audio.stack();
  });

  els.btnUndoLayer.addEventListener("click", undoTopLayer);
  els.btnTrashTray.addEventListener("click", trashTray);
  els.btnServe.addEventListener("click", serveOrder);
  els.btnFinishShift.addEventListener("click", finishShift);
  els.btnHome.addEventListener("click", () => {
    if (shift && !shift.sandbox) saveCareer();
    returnToLobby();
  });

  els.btnStartMute.addEventListener("click", () => {
    audio.toggleMute();
    updateMuteButtons();
  });
  els.btnMute.addEventListener("click", () => {
    audio.toggleMute();
    updateMuteButtons();
  });

  if (els.mobileTabBar) {
    els.mobileTabBar.querySelectorAll(".mob-tab").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        const target = tabBtn.dataset.tab;
        els.stationsGrid.setAttribute("data-active-tab", target);
        els.mobileTabBar.querySelectorAll(".mob-tab").forEach((b) => {
          b.classList.toggle("active", b === tabBtn);
        });
        audio.stack();
      });
    });
  }

  updateMuteButtons();
  returnToLobby();
})();
