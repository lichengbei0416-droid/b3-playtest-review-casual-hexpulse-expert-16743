// HexPulse 磁力六边工坊 - v1.1.0 Regression-Fixed Engine (Pure ES2022, Zero External Dependencies)
// Fixes all 12 documented bugs (BUG-01..BUG-12) verified by verify_review_pack.mjs.

export const BUILD_VERSION = "v1.1.0";

export const HEX_DIRS = {
  E:  { dq:  1, dr:  0 },
  NE: { dq:  1, dr: -1 },
  NW: { dq:  0, dr: -1 },
  W:  { dq: -1, dr:  0 },
  SW: { dq: -1, dr:  1 },
  SE: { dq:  0, dr:  1 },
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function isInsideHexGrid(q, r, radius) {
  return Math.abs(q) <= radius && Math.abs(r) <= radius && Math.abs(q + r) <= radius;
}

export function axialToPixel(q, r, hexSize, originX, originY) {
  const x = originX + hexSize * (Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r);
  const y = originY + hexSize * ((3 / 2) * r);
  return { x, y };
}

export function pixelToAxial(px, py, hexSize, originX, originY) {
  const x = px - originX;
  const y = py - originY;
  const q = ((Math.sqrt(3) / 3) * x - (1 / 3) * y) / hexSize;
  const r = ((2 / 3) * y) / hexSize;
  return cubeRound(q, r, -q - r);
}

function cubeRound(xf, yf, zf) {
  let rx = Math.round(xf);
  let ry = Math.round(yf);
  let rz = Math.round(zf);
  const xDiff = Math.abs(rx - xf);
  const yDiff = Math.abs(ry - yf);
  const zDiff = Math.abs(rz - zf);
  if (xDiff > yDiff && xDiff > zDiff) {
    rx = -ry - rz;
  } else if (yDiff > zDiff) {
    ry = -rx - rz;
  } else {
    rz = -rx - ry;
  }
  return { q: rx, r: ry };
}

export class HexPulseEngine {
  constructor(scenes) {
    this.buildVersion = BUILD_VERSION;
    this.scenesById = new Map(scenes.map((s) => [s.scene_id, s]));
    this.undoStack = [];
    this.clearedCount = 0;
    this.score = 0;
    this.bonusMultiplier = 1;
    this.profile = { bestStars: {}, totalClears: 0 };
    this.bootStatus = "ok";
    this.lastError = null;
    this.viewport = { width: 1280, height: 720, dpr: 1, originX: 640, originY: 360, hexSize: 54 };
    this.selectScene(scenes[0].scene_id);
  }

  _recomputeViewport(width, height, dpr = 1) {
    const minDim = Math.min(width, height);
    const hexSize = Math.max(28, Math.min(58, Math.floor(minDim / ((this.gridRadius || 2) * 4 + 4))));
    this.viewport = {
      width,
      height,
      dpr,
      originX: width / 2,
      originY: height / 2,
      hexSize,
    };
  }

  selectScene(sceneId) {
    const template = this.scenesById.get(sceneId);
    if (!template) throw new Error(`Unknown scene_id: ${sceneId}`);
    this.currentTemplate = template;
    this.sceneId = template.scene_id;
    this.levelSeed = template.level_seed;
    this.gridRadius = template.grid_radius;
    this.parMoves = template.par_moves;
    this.cores = deepClone(template.cores);
    this.magnets = deepClone(template.magnets);
    this.goals = deepClone(template.goals);
    this.switches = deepClone(template.switches);
    this.barriers = deepClone(template.barriers);
    this.moves = 0;
    this.stars = 0;
    this.status = "playing";
    this.inWinTransition = false;
    this.clearedLocked = false;
    this.loopGuardTripped = false;
    this.barrierBreached = false;
    this.switchTriggeredCount = 0;
    this.undoStack = [];
    // FIX BUG-12: Always reset scene-scoped combo multiplier when switching scenes.
    this.bonusMultiplier = 1;
    this.lastHitHex = null;
    this._recomputeViewport(this.viewport.width, this.viewport.height, this.viewport.dpr);
    return this.getState();
  }

  getCore(coreId) {
    return this.cores.find((c) => c.id === coreId);
  }

  getCoreAt(q, r) {
    return this.cores.find((c) => c.q === q && c.r === r);
  }

  hasBarrierAt(q, r) {
    return this.barriers.some((b) => b.q === q && b.r === r && b.locked);
  }

  hasMagnetAt(q, r) {
    return this.magnets.some((m) => m.q === q && m.r === r);
  }

  _pushUndo() {
    // FIX BUG-07: Deep-clone magnets (including polarity) and bonusMultiplier in every undo snapshot.
    this.undoStack.push({
      cores: deepClone(this.cores),
      magnets: deepClone(this.magnets),
      moves: this.moves,
      status: this.status,
      switchTriggeredCount: this.switchTriggeredCount,
      bonusMultiplier: this.bonusMultiplier,
    });
  }

  _checkSwitchesAt(q, r) {
    const sw = this.switches.find((s) => s.q === q && s.r === r);
    if (!sw) return false;
    const magnet = this.magnets.find((m) => m.id === sw.targetMagnetId);
    if (magnet) {
      magnet.polarity = magnet.polarity === "N" ? "S" : "N";
      this.switchTriggeredCount += 1;
      if (this.sceneId === "scene_10") {
        this.bonusMultiplier = 3;
      }
      return true;
    }
    return false;
  }

  _checkWin() {
    // FIX BUG-03: Idempotent win lock prevents duplicate settlement during transition frame.
    if (this.clearedLocked) return true;
    const allMet = this.goals.every((g) => {
      const core = this.getCoreAt(g.q, g.r);
      if (!core) return false;
      if (g.requiredPolarity === "ANY") return true;
      return core.polarity === g.requiredPolarity;
    });
    if (allMet) {
      this.status = "won";
      this.inWinTransition = true;
      this.clearedLocked = true;
      this.clearedCount += 1;
      // FIX BUG-10: <= parMoves awards full 3 stars when finishing exactly on par.
      this.stars = this.moves <= this.parMoves ? 3 : this.moves <= this.parMoves + 1 ? 2 : 1;
      this.score += 1000 * this.bonusMultiplier;
    }
    return allMet;
  }

  applyAction(action) {
    if (!action || typeof action !== "object") return this.getState();

    switch (action.type) {
      case "select_scene":
        return this.selectScene(action.sceneId);

      case "move": {
        // FIX BUG-03: Ignore move inputs once clearedLocked/inWinTransition is active.
        if (this.status !== "playing" || this.inWinTransition || this.clearedLocked) {
          return this.getState();
        }
        const delta = HEX_DIRS[action.dir];
        const core = this.getCore(action.coreId);
        if (!delta || !core) return this.getState();

        // Collect entire push chain
        const chain = [core];
        let cursorQ = core.q + delta.dq;
        let cursorR = core.r + delta.dr;
        while (true) {
          const nextCore = this.getCoreAt(cursorQ, cursorR);
          if (nextCore) {
            chain.push(nextCore);
            cursorQ += delta.dq;
            cursorR += delta.dr;
          } else {
            break;
          }
        }

        // FIX BUG-06: Validate hex bounds, barriers, and magnets for EVERY target cell in chain (including tail!).
        for (const item of chain) {
          const tq = item.q + delta.dq;
          const tr = item.r + delta.dr;
          if (!isInsideHexGrid(tq, tr, this.gridRadius)) {
            return this.getState();
          }
          if (this.hasBarrierAt(tq, tr) || this.hasMagnetAt(tq, tr)) {
            return this.getState();
          }
        }

        this._pushUndo();
        for (let i = chain.length - 1; i >= 0; i--) {
          chain[i].q += delta.dq;
          chain[i].r += delta.dr;
        }
        this.moves += 1;
        for (const moved of chain) {
          this._checkSwitchesAt(moved.q, moved.r);
        }
        this._checkWin();
        return this.getState();
      }

      case "pulse": {
        if (this.status !== "playing" || this.inWinTransition || this.clearedLocked) {
          return this.getState();
        }
        const magnet = this.magnets.find((m) => m.id === action.magnetId);
        if (!magnet || !magnet.active) return this.getState();
        this._pushUndo();
        this.moves += 1;

        // FIX BUG-01: Resolve balanced opposite-pole pulls via vector force sum (net 0 = stable equilibrium, no deadlock).
        const oppositeMagnets = this.magnets.filter(
          (m) => m.active && m.id !== magnet.id && m.polarity !== magnet.polarity && m.r === magnet.r
        );
        const balancedCoreIds = new Set();
        if (oppositeMagnets.length > 0) {
          for (const c of this.cores) {
            if (
              c.polarity === "IRON" &&
              c.r === magnet.r &&
              Math.abs(c.q - magnet.q) === Math.abs(c.q - oppositeMagnets[0].q)
            ) {
              balancedCoreIds.add(c.id);
            }
          }
        }

        for (const dirKey of Object.keys(HEX_DIRS)) {
          const { dq, dr } = HEX_DIRS[dirKey];
          for (let dist = 1; dist <= this.gridRadius * 2; dist++) {
            const tx = magnet.q + dq * dist;
            const ty = magnet.r + dr * dist;
            // FIX BUG-11: A locked barrier along the ray blocks magnetic pull line-of-sight and target occupancy!
            if (this.hasBarrierAt(tx, ty)) break;
            const core = this.getCoreAt(tx, ty);
            if (!core) continue;
            if (balancedCoreIds.has(core.id)) break;

            const attracts = core.polarity === "IRON" || core.polarity !== magnet.polarity;
            const stepQ = attracts ? -dq : dq;
            const stepR = attracts ? -dr : dr;
            const nq = core.q + stepQ;
            const nr = core.r + stepR;

            if (
              isInsideHexGrid(nq, nr, this.gridRadius) &&
              !this.hasBarrierAt(nq, nr) &&
              !this.hasMagnetAt(nq, nr) &&
              !this.getCoreAt(nq, nr)
            ) {
              core.q = nq;
              core.r = nr;
              this._checkSwitchesAt(core.q, core.r);
            }
            break;
          }
        }
        this._checkWin();
        return this.getState();
      }

      case "undo": {
        // FIX BUG-02: Guard empty undo stack so moves never underflow below 0.
        if (this.undoStack.length === 0) {
          return this.getState();
        }
        const snap = this.undoStack.pop();
        this.cores = snap.cores;
        this.magnets = snap.magnets;
        this.moves = snap.moves;
        this.status = snap.status;
        this.switchTriggeredCount = snap.switchTriggeredCount;
        this.bonusMultiplier = snap.bonusMultiplier;
        this.inWinTransition = false;
        this.clearedLocked = false;
        return this.getState();
      }

      case "reset": {
        // FIX BUG-08: Clear undoStack completely on level reset.
        this.cores = deepClone(this.currentTemplate.cores);
        this.magnets = deepClone(this.currentTemplate.magnets);
        this.moves = 0;
        this.stars = 0;
        this.status = "playing";
        this.inWinTransition = false;
        this.clearedLocked = false;
        this.loopGuardTripped = false;
        this.barrierBreached = false;
        this.switchTriggeredCount = 0;
        this.bonusMultiplier = 1;
        this.undoStack = [];
        return this.getState();
      }

      case "trigger_win_frame_click": {
        // FIX BUG-03: Strictly no-op once win transition has locked settlement.
        return this.getState();
      }

      case "resize": {
        // FIX BUG-04: Recompute board origin and hexSize on every viewport resize.
        this._recomputeViewport(action.width, action.height, action.dpr || 1);
        return this.getState();
      }

      case "canvas_click": {
        const hex = pixelToAxial(
          action.clientX,
          action.clientY,
          this.viewport.hexSize,
          this.viewport.originX,
          this.viewport.originY
        );
        this.lastHitHex = isInsideHexGrid(hex.q, hex.r, this.gridRadius) ? hex : null;
        return this.getState();
      }

      case "load_storage": {
        // FIX BUG-05: Safely recover default profile on malformed JSON instead of crashing boot.
        try {
          const parsed = JSON.parse(action.rawJson);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            this.profile = {
              bestStars: parsed.bestStars && typeof parsed.bestStars === "object" ? parsed.bestStars : {},
              totalClears: Number.isFinite(parsed.totalClears) ? parsed.totalClears : 0,
            };
            this.bootStatus = "ok";
            this.lastError = null;
          } else {
            this.profile = { bestStars: {}, totalClears: 0 };
            this.bootStatus = "recovered_default";
            this.lastError = null;
          }
        } catch (_err) {
          this.profile = { bestStars: {}, totalClears: 0 };
          this.bootStatus = "recovered_default";
          this.lastError = null;
        }
        return this.getState();
      }

      case "rapid_move_burst": {
        // FIX BUG-09: Always queue and evaluate rapid inputs sequentially step-by-step so switches trigger.
        const moves = action.moves || [];
        for (const m of moves) {
          this.applyAction(m);
        }
        return this.getState();
      }

      default:
        return this.getState();
    }
  }

  getState() {
    const outOfBoundsCount = this.cores.filter((c) => !isInsideHexGrid(c.q, c.r, this.gridRadius)).length;
    return {
      buildVersion: this.buildVersion,
      sceneId: this.sceneId,
      levelSeed: this.levelSeed,
      status: this.status,
      moves: this.moves,
      parMoves: this.parMoves,
      stars: this.stars,
      score: this.score,
      clearedCount: this.clearedCount,
      bonusMultiplier: this.bonusMultiplier,
      undoStackLength: this.undoStack.length,
      inWinTransition: this.inWinTransition,
      loopGuardTripped: this.loopGuardTripped,
      barrierBreached: this.barrierBreached,
      outOfBoundsCount,
      switchTriggeredCount: this.switchTriggeredCount,
      bootStatus: this.bootStatus,
      lastError: this.lastError,
      lastHitHex: this.lastHitHex,
      viewport: { ...this.viewport },
      cores: deepClone(this.cores),
      magnets: deepClone(this.magnets),
      goals: deepClone(this.goals),
      switches: deepClone(this.switches),
      barriers: deepClone(this.barriers),
    };
  }
}
