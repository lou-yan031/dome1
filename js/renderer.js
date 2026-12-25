(function () {
  function lerp(a, b, t) {
    return a + (b - a) * Math.max(0, Math.min(1, t));
  }

  function lerpColor(c1, c2, t) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return `rgb(${r}, ${g}, ${b})`;
  }

  function getPattyColor(cookPct) {
    // 0: raw pink -> 0.55: seared -> 0.9: juicy brown -> 1.2+: burnt charcoal
    const raw = [232, 118, 128];
    const mid = [166, 98, 72];
    const perfect = [94, 50, 30];
    const burnt = [32, 24, 24];

    if (cookPct <= 0.5) return lerpColor(raw, mid, cookPct / 0.5);
    if (cookPct <= 0.95) return lerpColor(mid, perfect, (cookPct - 0.5) / 0.45);
    return lerpColor(perfect, burnt, (cookPct - 0.95) / 0.35);
  }

  function drawGrill(canvas, slots, tick) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Metallic Griddle Background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#4f4a4a");
    bg.addColorStop(0.2, "#3c3737");
    bg.addColorStop(1, "#2a2525");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Back steel splash guard
    ctx.fillStyle = "#6e6868";
    ctx.fillRect(0, 0, w, 26);
    ctx.fillStyle = "#8a8383";
    ctx.fillRect(0, 22, w, 4);

    // Heating grate lines
    ctx.strokeStyle = "rgba(255, 110, 50, 0.18)";
    ctx.lineWidth = 3;
    for (let x = 22; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 30);
      ctx.lineTo(x - 10, h - 10);
      ctx.stroke();
    }

    const slotCenters = [w * 0.2, w * 0.5, w * 0.8];
    slots.forEach((slot, idx) => {
      const cx = slotCenters[idx];
      const cy = h * 0.58;

      // Burner ring glow
      ctx.save();
      const glowAlpha = slot.hasPatty ? 0.45 + Math.sin(tick * 0.15) * 0.12 : 0.16;
      const rad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 62);
      rad.addColorStop(0, `rgba(255, 95, 35, ${glowAlpha})`);
      rad.addColorStop(1, "rgba(255, 95, 35, 0)");
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 64, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (!slot.hasPatty) {
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.ellipse(cx, cy, 44, 24, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.font = "bold 12px Microsoft JhengHei, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`烤位 ${idx + 1}`, cx, cy + 4);
        return;
      }

      // Draw 3D Patty (top shows active face or flipped)
      const currentFace = slot.face === 0 ? slot.sideA : slot.sideB;
      const otherFace = slot.face === 0 ? slot.sideB : slot.sideA;
      const topCol = getPattyColor(currentFace);
      const edgeCol = getPattyColor(Math.max(currentFace, otherFace) * 0.9);

      // Shadow
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12, 46, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Thickness side
      ctx.fillStyle = edgeCol;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 7, 44, 21, 0, 0, Math.PI * 2);
      ctx.fill();

      // Top face
      ctx.fillStyle = topCol;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 44, 21, 0, 0, Math.PI * 2);
      ctx.fill();

      // Grill char stripes when seared
      if (currentFace > 0.45) {
        ctx.strokeStyle = "rgba(28, 16, 12, 0.55)";
        ctx.lineWidth = 3;
        [-18, 0, 18].forEach((ox) => {
          ctx.beginPath();
          ctx.moveTo(cx + ox - 8, cy - 12);
          ctx.lineTo(cx + ox + 8, cy + 12);
          ctx.stroke();
        });
      }

      // Sizzle oil bubbles & steam / burnt smoke
      const isBurnt = slot.sideA >= 1.18 || slot.sideB >= 1.18;
      for (let s = 0; s < 5; s++) {
        const sy = cy - 12 - ((tick * 1.1 + s * 14 + idx * 9) % 52);
        const sx = cx - 22 + ((s * 13 + idx * 7) % 44) + Math.sin(tick * 0.14 + s) * 5;
        ctx.fillStyle = isBurnt ? "rgba(35, 32, 32, 0.72)" : "rgba(255, 250, 235, 0.55)";
        ctx.beginPath();
        ctx.arc(sx, sy, isBurnt ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Face status badge above patty
      let tag = "煎烤中";
      let tagCol = "#ffe8b3";
      if (isBurnt) {
        tag = "💀 烤焦了!";
        tagCol = "#ff7676";
      } else if (slot.sideA >= 0.78 && slot.sideB >= 0.78) {
        tag = "✅ 完美可起鍋!";
        tagCol = "#72f2a6";
      } else if (currentFace >= 0.78 && otherFace < 0.78) {
        tag = "🔄 該翻面囉!";
        tagCol = "#ffd447";
      }

      ctx.font = "bold 12px Microsoft JhengHei, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(20, 12, 10, 0.85)";
      ctx.fillRect(cx - 46, cy - 42, 92, 19);
      ctx.fillStyle = tagCol;
      ctx.fillText(tag, cx, cy - 28);
    });
  }

  function drawBurgerLayer(ctx, id, cx, y, tick) {
    if (id === "bun_bottom") {
      ctx.fillStyle = "#c9853b";
      ctx.beginPath();
      ctx.ellipse(cx, y + 6, 76, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#eab063";
      ctx.beginPath();
      ctx.ellipse(cx, y, 76, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === "patty") {
      ctx.fillStyle = "#472315";
      ctx.beginPath();
      ctx.ellipse(cx, y + 6, 78, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6e3922";
      ctx.beginPath();
      ctx.ellipse(cx, y, 78, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === "cheese") {
      ctx.fillStyle = "#ffd13b";
      ctx.beginPath();
      ctx.ellipse(cx, y, 74, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      // Melted cheese triangles hanging over side
      ctx.beginPath();
      ctx.moveTo(cx - 56, y + 5);
      ctx.lineTo(cx - 32, y + 20);
      ctx.lineTo(cx - 12, y + 8);
      ctx.lineTo(cx + 15, y + 22);
      ctx.lineTo(cx + 42, y + 8);
      ctx.closePath();
      ctx.fill();
    } else if (id === "lettuce") {
      ctx.fillStyle = "#45b85b";
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(cx + i * 21, y + (i % 2 === 0 ? 2 : -2), 18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#6ee082";
      ctx.beginPath();
      ctx.ellipse(cx, y - 3, 66, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === "tomato") {
      [-30, 30].forEach((ox) => {
        ctx.fillStyle = "#d9342b";
        ctx.beginPath();
        ctx.ellipse(cx + ox, y + 3, 34, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ff685e";
        ctx.beginPath();
        ctx.ellipse(cx + ox, y, 30, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (id === "bacon") {
      [-22, 18].forEach((ox) => {
        ctx.fillStyle = "#b53636";
        ctx.fillRect(cx + ox - 36, y - 4, 72, 10);
        ctx.fillStyle = "#ffcabd";
        ctx.fillRect(cx + ox - 32, y - 1, 64, 3);
      });
    } else if (id === "onion") {
      [-28, 28].forEach((ox) => {
        ctx.strokeStyle = "#e8a838";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.ellipse(cx + ox, y + 1, 24, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
    } else if (id === "egg") {
      ctx.fillStyle = "#fffdf5";
      ctx.beginPath();
      ctx.ellipse(cx, y + 2, 66, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffb703";
      ctx.beginPath();
      ctx.ellipse(cx, y - 2, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === "sauce") {
      ctx.strokeStyle = "#e62e25";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 56, y);
      for (let x = -42; x <= 56; x += 14) {
        ctx.lineTo(cx + x, y + (x % 28 === 0 ? -4 : 4));
      }
      ctx.stroke();
    } else if (id === "mustard") {
      ctx.strokeStyle = "#f2b824";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 56, y);
      for (let x = -42; x <= 56; x += 14) {
        ctx.lineTo(cx + x, y + (x % 28 === 0 ? 4 : -4));
      }
      ctx.stroke();
    } else if (id === "pickle") {
      [-34, 0, 34].forEach((ox) => {
        ctx.fillStyle = "#2d7d3e";
        ctx.beginPath();
        ctx.ellipse(cx + ox, y + 2, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#76cf6b";
        ctx.beginPath();
        ctx.ellipse(cx + ox, y, 18, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (id === "mushroom") {
      [-34, -10, 14, 38].forEach((ox) => {
        ctx.fillStyle = "#6e4b3a";
        ctx.beginPath();
        ctx.ellipse(cx + ox, y + 1, 16, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#a37b65";
        ctx.beginPath();
        ctx.ellipse(cx + ox, y - 1, 11, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (id === "avocado") {
      [-26, 26].forEach((ox) => {
        ctx.fillStyle = "#4b822f";
        ctx.beginPath();
        ctx.ellipse(cx + ox, y + 2, 34, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#a8db6b";
        ctx.beginPath();
        ctx.ellipse(cx + ox, y, 29, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (id === "hashbrown") {
      ctx.fillStyle = "#c7811c";
      ctx.beginPath();
      ctx.roundRect(cx - 66, y - 4, 132, 16, 8);
      ctx.fill();
      ctx.fillStyle = "#f2b844";
      ctx.beginPath();
      ctx.roundRect(cx - 64, y - 7, 128, 13, 7);
      ctx.fill();
      ctx.fillStyle = "#ffd97d";
      [-40, -18, 8, 32].forEach((ox) => ctx.fillRect(cx + ox, y - 3, 6, 4));
    } else if (id === "bun_top") {
      // Glossy dome top bun
      ctx.fillStyle = "#d98f3f";
      ctx.beginPath();
      ctx.ellipse(cx, y + 4, 76, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f2b45a";
      ctx.beginPath();
      ctx.arc(cx, y + 2, 74, Math.PI, 0);
      ctx.fill();
      // Sesame seeds
      ctx.fillStyle = "#fff6d6";
      [
        [-38, -14], [-14, -22], [18, -20], [40, -12], [-20, -8], [8, -10], [28, -4]
      ].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.ellipse(cx + sx, y + sy, 4, 2, 0.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  function drawBurgerScene(canvas, stackIds, ingredientMap, trayExtras, tick) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle spot glow
    const bg = ctx.createRadialGradient(w / 2, h * 0.55, 20, w / 2, h * 0.55, w * 0.65);
    bg.addColorStop(0, "#543c35");
    bg.addColorStop(1, "#291d19");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Diner tray & plate
    const plateX = w * 0.5;
    const plateY = h * 0.84;
    ctx.fillStyle = "#f5efe6";
    ctx.strokeStyle = "#cfc3b4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(plateX, plateY, 108, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Optional Fries on tray left
    if (trayExtras && trayExtras.fries) {
      const fx = w * 0.16;
      const fy = h * 0.72;
      ctx.fillStyle = "#f7c443";
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(fx - 14 + i * 5, fy - 24 - (i % 2) * 5, 4, 22);
      }
      ctx.fillStyle = "#d9433b";
      ctx.beginPath();
      ctx.moveTo(fx - 18, fy - 12);
      ctx.lineTo(fx + 18, fy - 12);
      ctx.lineTo(fx + 14, fy + 16);
      ctx.lineTo(fx - 14, fy + 16);
      ctx.closePath();
      ctx.fill();
    }

    // Optional Drink on tray right
    if (trayExtras && trayExtras.drink) {
      const dx = w * 0.85;
      const dy = h * 0.69;
      ctx.fillStyle = trayExtras.drink === "cola" ? "#472518" : "#ffe066";
      ctx.beginPath();
      ctx.moveTo(dx - 16, dy - 20);
      ctx.lineTo(dx + 16, dy - 20);
      ctx.lineTo(dx + 12, dy + 22);
      ctx.lineTo(dx - 12, dy + 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(dx - 18, dy - 24, 36, 6);
      // Straw
      ctx.strokeStyle = "#d9433b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(dx + 2, dy - 24);
      ctx.lineTo(dx + 10, dy - 42);
      ctx.stroke();
    }

    if (!stackIds || stackIds.length === 0) {
      ctx.fillStyle = "rgba(255, 244, 214, 0.5)";
      ctx.font = "bold 13px Microsoft JhengHei, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("點擊下方食材開始組裝漢堡", plateX, plateY - 20);
      return;
    }

    // Stack layers bottom-up
    let curY = plateY - 6;
    stackIds.forEach((id, idx) => {
      const meta = ingredientMap[id];
      const stepH = meta ? meta.height : 12;
      const sway = Math.sin(tick * 0.06 + idx * 0.5) * 0.6;
      drawBurgerLayer(ctx, id, plateX + sway, curY, tick);
      curY -= stepH;
    });
  }

  window.BurgerSim = window.BurgerSim || {};
  window.BurgerSim.renderer = {
    drawGrill,
    drawBurgerScene
  };
})();
