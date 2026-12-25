(function () {
  const INGREDIENTS = [
    { id: "bun_bottom", name: "下層麵包", emoji: "🍞", unlockedByDefault: true, startStock: 14, packQty: 10, packCost: 20, height: 18 },
    { id: "patty", name: "多汁熟肉排", emoji: "🥩", unlockedByDefault: true, startStock: 12, packQty: 6, packCost: 25, height: 17, needsCookedPatty: true },
    { id: "cheese", name: "切達起司", emoji: "🧀", unlockedByDefault: true, startStock: 12, packQty: 8, packCost: 18, height: 8 },
    { id: "lettuce", name: "脆綠生菜", emoji: "🥬", unlockedByDefault: true, startStock: 12, packQty: 8, packCost: 15, height: 11 },
    { id: "tomato", name: "鮮切番茄", emoji: "🍅", unlockedByDefault: true, startStock: 12, packQty: 8, packCost: 15, height: 10 },
    { id: "sauce", name: "番茄醬", emoji: "🥫", unlockedByDefault: true, startStock: 14, packQty: 10, packCost: 12, height: 6 },

    // Unlockable & Purchasable Gourmet Ingredients
    { id: "pickle", name: "酸甜酸黃瓜", emoji: "🥒", unlockedByDefault: false, unlockCost: 75, packQty: 8, packCost: 20, height: 7 },
    { id: "mustard", name: "蜂蜜芥末醬", emoji: "🍯", unlockedByDefault: false, unlockCost: 85, packQty: 8, packCost: 20, height: 6 },
    { id: "bacon", name: "香酥培根", emoji: "🥓", unlockedByDefault: false, unlockCost: 110, packQty: 6, packCost: 28, height: 9 },
    { id: "onion", name: "酥炸洋蔥圈", emoji: "🧅", unlockedByDefault: false, unlockCost: 130, packQty: 6, packCost: 28, height: 12 },
    { id: "egg", name: "太陽荷包蛋", emoji: "🍳", unlockedByDefault: false, unlockCost: 150, packQty: 6, packCost: 30, height: 10 },
    { id: "mushroom", name: "奶油炒蘑菇", emoji: "🍄", unlockedByDefault: false, unlockCost: 170, packQty: 6, packCost: 32, height: 9 },
    { id: "avocado", name: "新鮮酪梨片", emoji: "🥑", unlockedByDefault: false, unlockCost: 190, packQty: 6, packCost: 35, height: 9 },
    { id: "hashbrown", name: "金黃脆薯餅", emoji: "🥔", unlockedByDefault: false, unlockCost: 210, packQty: 6, packCost: 38, height: 13 },

    { id: "bun_top", name: "芝麻頂麵包", emoji: "🍔", unlockedByDefault: true, startStock: 14, packQty: 10, packCost: 20, height: 22 }
  ];

  const INGREDIENT_MAP = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));

  const UPGRADES = [
    {
      id: "turbo_grill",
      name: "雙倍導熱鐵板",
      emoji: "🔥",
      cost: 160,
      desc: "鐵板煎肉排速度提升 +35%，高峰期出餐超快！"
    },
    {
      id: "burn_guard",
      name: "智慧溫控防焦系統",
      emoji: "🌡️",
      cost: 180,
      desc: "肉排進入完美熟度後烤焦速度減半，不易失誤烤焦"
    },
    {
      id: "turbo_fryer",
      name: "高壓速炸薯條鍋",
      emoji: "🍟",
      cost: 140,
      desc: "薯條油炸時間縮短 30%，輕鬆撈起黃金脆薯"
    },
    {
      id: "tip_jar",
      name: "美式復古小費罐",
      emoji: "💰",
      cost: 200,
      desc: "所有完美餐點額外獲得 +30% 顧客小費"
    }
  ];

  const CUSTOMER_NAMES = [
    "大學生阿凱", "上班族雅婷", "重機騎士阿豪", "美食部落客莉莉", "夜班工程師小宇", "熱愛漢堡的湯姆"
  ];

  const GOURMET_EXTRA_IDS = [
    "cheese", "lettuce", "tomato", "sauce",
    "pickle", "mustard", "bacon", "onion", "egg", "mushroom", "avocado", "hashbrown"
  ];

  function createStarterStock() {
    const stock = {};
    INGREDIENTS.forEach((ing) => {
      stock[ing.id] = ing.unlockedByDefault ? (ing.startStock || 12) : 0;
    });
    return stock;
  }

  function generateOrder(day, unlockedIngIds) {
    const unlockedSet = new Set(unlockedIngIds);
    const extrasPool = GOURMET_EXTRA_IDS.filter((id) => unlockedSet.has(id));

    const isDouble = day >= 2 && Math.random() < Math.min(0.55, 0.2 + day * 0.08);
    const layers = ["bun_bottom", "patty"];

    const numToppings = 1 + Math.floor(Math.random() * Math.min(4, 1 + day));
    for (let i = 0; i < numToppings; i++) {
      const pick = extrasPool[Math.floor(Math.random() * extrasPool.length)];
      if (!layers.includes(pick) || pick === "cheese") {
        layers.push(pick);
      }
    }

    if (isDouble) {
      layers.push("patty");
      if (Math.random() < 0.7) layers.push("cheese");
    }

    layers.push("bun_top");

    // Sides & Drink
    const wantFries = Math.random() < 0.6;
    const drinkRoll = Math.random();
    let wantDrink = null;
    if (drinkRoll < 0.35) wantDrink = "cola";
    else if (drinkRoll < 0.68) wantDrink = "lemon";

    // Bonus price for gourmet ingredients!
    const gourmetBonus = layers.reduce((acc, id) => {
      const meta = INGREDIENT_MAP[id];
      return acc + (meta && !meta.unlockedByDefault ? 14 : 0);
    }, 0);

    const basePrice = 35 + layers.length * 14 + gourmetBonus + (isDouble ? 25 : 0) + (wantFries ? 35 : 0) + (wantDrink ? 30 : 0);
    const patience = 45 + layers.length * 4 + (wantFries ? 8 : 0) + (wantDrink ? 6 : 0);
    const cust = CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)];

    let burgerTitle = "美式手作堡";
    if (isDouble) burgerTitle = "雙層霸王漢堡";
    else if (layers.includes("avocado")) burgerTitle = "鮮酪梨加州堡";
    else if (layers.includes("hashbrown")) burgerTitle = "黃金薯餅厚牛堡";
    else if (layers.includes("mushroom")) burgerTitle = "奶油蘑菇起司堡";
    else if (layers.includes("bacon")) burgerTitle = "煙燻培根堡";
    else if (layers.includes("cheese")) burgerTitle = "經典起司堡";

    return {
      uid: `ord_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      customerName: cust,
      title: burgerTitle,
      layers,
      wantFries,
      wantDrink,
      price: basePrice,
      patience,
      maxPatience: patience
    };
  }

  window.BurgerSim = window.BurgerSim || {};
  window.BurgerSim.data = {
    INGREDIENTS,
    INGREDIENT_MAP,
    UPGRADES,
    createStarterStock,
    generateOrder
  };
})();
