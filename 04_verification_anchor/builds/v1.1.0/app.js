import { HexPulseEngine, axialToPixel, isInsideHexGrid, BUILD_VERSION } from "./engine.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const sceneSelect = document.getElementById("scene-select");
const sceneDesc = document.getElementById("scene-desc");
const banner = document.getElementById("banner");
const btnCb = document.getElementById("btn-cb");

const hudScene = document.getElementById("hud-scene");
const hudSeed = document.getElementById("hud-seed");
const hudMoves = document.getElementById("hud-moves");
const hudStars = document.getElementById("hud-stars");
const hudScore = document.getElementById("hud-score");
const hudMult = document.getElementById("hud-mult");
const hudStatus = document.getElementById("hud-status");

let engine = null;
let scenesData = [];
let selectedCoreId = "C1";
let highContrastSymbols = true;

function drawHex(cx, cy, size, fill, stroke, lineWidth = 1.5) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    const px = cx + size * Math.cos(angle);
    const py = cy + size * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function render() {
  if (!engine) return;
  const st = engine.getState();
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const hexSize = engine.gridRadius >= 3 ? 44 : 52;
  const ox = w / 2;
  const oy = h / 2;

  for (let q = -engine.gridRadius; q <= engine.gridRadius; q++) {
    for (let r = -engine.gridRadius; r <= engine.gridRadius; r++) {
      if (!isInsideHexGrid(q, r, engine.gridRadius)) continue;
      const { x, y } = axialToPixel(q, r, hexSize, ox, oy);
      drawHex(x, y, hexSize - 2, "#152238", "#2b4263", 1.5);
    }
  }

  for (const b of st.barriers) {
    const { x, y } = axialToPixel(b.q, b.r, hexSize, ox, oy);
    drawHex(x, y, hexSize - 4, "#334155", "#94a3b8", 2.2);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("BARRIER", x, y);
  }

  for (const g of st.goals) {
    const { x, y } = axialToPixel(g.q, g.r, hexSize, ox, oy);
    drawHex(x, y, hexSize - 8, "rgba(16,185,129,0.20)", "#10b981", 2.5);
    ctx.fillStyle = "#a7f3d0";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`GOAL:${g.requiredPolarity}`, x, y + hexSize * 0.44);
  }

  for (const sw of st.switches) {
    const { x, y } = axialToPixel(sw.q, sw.r, hexSize, ox, oy);
    drawHex(x, y, hexSize - 10, "rgba(245,158,11,0.24)", "#fbbf24", 2.2);
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${sw.id}⇄${sw.targetMagnetId}`, x, y);
  }

  for (const m of st.magnets) {
    const { x, y } = axialToPixel(m.q, m.r, hexSize, ox, oy);
    const fill = m.polarity === "N" ? "#e11d48" : "#0284c7";
    drawHex(x, y, hexSize - 6, fill, "#f8fafc", 2.2);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const sym = highContrastSymbols ? (m.polarity === "N" ? "▲N" : "▼S") : m.polarity;
    ctx.fillText(`${m.id} ${sym}`, x, y);
  }

  for (const c of st.cores) {
    const { x, y } = axialToPixel(c.q, c.r, hexSize, ox, oy);
    ctx.beginPath();
    ctx.arc(x, y, hexSize * 0.46, 0, Math.PI * 2);
    ctx.fillStyle = c.polarity === "N" ? "#f43f5e" : c.polarity === "S" ? "#38bdf8" : "#cbd5e1";
    ctx.fill();
    ctx.lineWidth = c.id === selectedCoreId ? 3.5 : 1.5;
    ctx.strokeStyle = c.id === selectedCoreId ? "#fde047" : "#f8fafc";
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const tag = highContrastSymbols
      ? `${c.id}:${c.polarity === "IRON" ? "Fe" : c.polarity === "N" ? "▲N" : "▼S"}`
      : c.id;
    ctx.fillText(tag, x, y);
  }

  hudScene.textContent = st.sceneId;
  hudSeed.textContent = st.levelSeed;
  hudMoves.textContent = `${st.moves} / ${st.parMoves}`;
  hudStars.textContent = "★".repeat(st.stars) + "☆".repeat(3 - st.stars);
  hudScore.textContent = String(st.score);
  hudMult.textContent = `x${st.bonusMultiplier}`;
  hudStatus.textContent = st.status;
  const tpl = scenesData.find((s) => s.scene_id === st.sceneId);
  if (tpl) {
    sceneDesc.textContent = `${tpl.title} · 难度：${tpl.difficulty_tier} · 机制：${tpl.mechanics.join(", ")}`;
  }
  if (st.status === "won") {
    banner.textContent = `关卡 ${st.sceneId} 通关！步数 ${st.moves}/${st.parMoves}，获得 ${st.stars} 星，累计得分 ${st.score}（原子锁已防双结算）。`;
  } else {
    banner.textContent = `v1.1.0 修复版 · 选中 ${selectedCoreId} · 撤回栈深度 ${st.undoStackLength}。`;
  }
}

async function boot() {
  const resp = await fetch("../../scene_index.json");
  const idx = await resp.json();
  scenesData = idx.scenes;
  engine = new HexPulseEngine(scenesData);
  selectedCoreId = engine.cores[0]?.id || "C1";

  sceneSelect.innerHTML = "";
  for (const s of scenesData) {
    const opt = document.createElement("option");
    opt.value = s.scene_id;
    opt.textContent = `${s.scene_id} · ${s.title}`;
    sceneSelect.appendChild(opt);
  }

  sceneSelect.addEventListener("change", () => {
    engine.applyAction({ type: "select_scene", sceneId: sceneSelect.value });
    selectedCoreId = engine.cores[0]?.id || "C1";
    render();
  });

  document.querySelectorAll("[data-dir]").forEach((btn) => {
    btn.addEventListener("click", () => {
      engine.applyAction({ type: "move", coreId: selectedCoreId, dir: btn.dataset.dir });
      render();
    });
  });

  document.getElementById("btn-pulse").addEventListener("click", () => {
    const m = engine.magnets[0];
    if (m) {
      engine.applyAction({ type: "pulse", magnetId: m.id });
      render();
    }
  });

  document.getElementById("btn-undo").addEventListener("click", () => {
    engine.applyAction({ type: "undo" });
    render();
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    engine.applyAction({ type: "reset" });
    render();
  });

  btnCb.addEventListener("click", () => {
    highContrastSymbols = !highContrastSymbols;
    btnCb.textContent = `色盲高对比符号：${highContrastSymbols ? "开" : "关"}`;
    render();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "z" || e.key === "Z") {
      engine.applyAction({ type: "undo" });
      render();
    } else if (e.key === "r" || e.key === "R") {
      engine.applyAction({ type: "reset" });
      render();
    } else if (e.key === " ") {
      e.preventDefault();
      const m = engine.magnets[0];
      if (m) {
        engine.applyAction({ type: "pulse", magnetId: m.id });
        render();
      }
    }
  });

  window.__HEXPULSE__ = {
    version: BUILD_VERSION,
    getState: () => engine.getState(),
    applyAction: (act) => {
      const res = engine.applyAction(act);
      sceneSelect.value = res.sceneId;
      selectedCoreId = res.cores[0]?.id || "C1";
      render();
      return res;
    },
  };

  render();
}

boot();
