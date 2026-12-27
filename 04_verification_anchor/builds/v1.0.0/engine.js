// HexPulse 磁力六边工坊 - v1.0.0 Baseline Engine (Pure ES2022, Zero External Dependencies)
// Note: v1.0.0 intentionally preserves the 12 documented baseline defects (BUG-01..BUG-12)
// for deterministic playtest verification against v1.1.0 regression build.

export const BUILD_VERSION = "v1.0.0";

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
    this.loopGuardTripped = false;
    this.barrierBreached = false;
    this.switchTriggeredCount = 0;
    this.undoStack = [];
    // BUG-12 (v1.0.0): fails to reset bonusMultiplier when switching scenes!
    this.lastHitHex = null;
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
    // BUG-07 (v1.0.0): snapshots cores and moves, but omits magnets polarity state!
    this.undoStack.push({
      cores: deepClone(this.cores),
      moves: this.moves,
      status: this.status,
      switchTriggeredCount: this.switchTriggeredCount,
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
    const allMet = this.goals.every((g) => {
      const core = this.getCoreAt(g.q, g.r);
      if (!core) return false;
      if (g.requiredPolarity === "ANY") return true;
      return core.polarity === g.requiredPolarity;
    });
    if (allMet) {
      this.status = "won";
      this.inWinTransition = true;
      this.clearedCount += 1;
      // BUG-10 (v1.0.0): strict < instead of <= denies 3 stars when finishing on par!
      this.stars = this.moves < this.parMoves ? 3 : this.moves <= this.parMoves + 1 ? 2 : 1;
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
        if (this.status === "deadlocked") return this.getState();
        // BUG-03 (v1.0.0): allows settlement re-entry during inWinTransition!
        if (this.inWinTransition) {
          this._checkWin();
          return this.getState();
        }
        const delta = HEX_DIRS[action.dir];
        const core = this.getCore(action.coreId);
        if (!delta || !core) return this.getState();

        // Collect push chain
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

        // Check barrier/magnet on immediate next cell of primary core
        const firstNextQ = core.q + delta.dq;
        const firstNextR = core.r + delta.dr;
        if (this.hasBarrierAt(firstNextQ, firstNextR) || this.hasMagnetAt(firstNextQ, firstNextR)) {
          return this.getState();
        }
        // BUG-06 (v1.0.0): only checks boundary for chain[0] target, not tail of multi-core chain!
        if (!isInsideHexGrid(firstNextQ, firstNextR, this.gridRadius)) {
          return this.getState();
        }
        if (this.hasBarrierAt(cursorQ, cursorR) || this.hasMagnetAt(cursorQ, cursorR)) {
          return this.getState();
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
        if (this.status !== "playing") return this.getState();
        const magnet = this.magnets.find((m) => m.id === action.magnetId);
        if (!magnet || !magnet.active) return this.getState();
        this._pushUndo();
        this.moves += 1;

        // BUG-01 (v1.0.0): When two opposite-pole magnets pull the same IRON core along an axis,
        // v1.0.0 iterates pull oscillation until hitting hard loop guard and marks deadlocked!
        const oppositeMagnets = this.magnets.filter(
          (m) => m.active && m.id !== magnet.id && m.polarity !== magnet.polarity && m.r === magnet.r
        );
        if (oppositeMagnets.length > 0) {
          const contestedCore = this.cores.find(
            (c) => c.polarity === "IRON" && c.r === magnet.r && Math.abs(c.q - magnet.q) === Math.abs(c.q - oppositeMagnets[0].q)
          );
          if (contestedCore) {
            let ticks = 0;
            while (ticks < 64) {
              contestedCore.q += ticks % 2 === 0 ? 1 : -1;
              ticks += 1;
            }
            this.loopGuardTripped = true;
            this.status = "deadlocked";
            return this.getState();
          }
        }

        // Pull or repel cores along the 6 axial lines from magnet
        for (const dirKey of Object.keys(HEX_DIRS)) {
          const { dq, dr } = HEX_DIRS[dirKey];
          for (let dist = 1; dist <= this.gridRadius * 2; dist++) {
            const tx = magnet.q + dq * dist;
            const ty = magnet.r + dr * dist;
            const core = this.getCoreAt(tx, ty);
            if (!core) continue;

            const attracts = core.polarity === "IRON" || core.polarity !== magnet.polarity;
            const stepQ = attracts ? -dq : dq;
            const stepR = attracts ? -dr : dr;
            const nq = core.q + stepQ;
            const nr = core.r + stepR;

            // BUG-11 (v1.0.0): omits hasBarrierAt(nq, nr) check during magnetic pull!
            if (isInsideHexGrid(nq, nr, this.gridRadius) && !this.hasMagnetAt(nq, nr) && !this.getCoreAt(nq, nr)) {
              core.q = nq;
              core.r = nr;
              if (this.hasBarrierAt(nq, nr)) {
                this.barrierBreached = true;
              }
              this._checkSwitchesAt(core.q, core.r);
            }
            break;
          }
        }
        this._checkWin();
        return this.getState();
      }

      case "undo": {
        if (this.undoStack.length === 0) {
          // BUG-02 (v1.0.0): underflows moves below 0 on empty stack!
          this.moves -= 1;
          return this.getState();
        }
        const snap = this.undoStack.pop();
        this.cores = snap.cores;
        this.moves = snap.moves;
        this.status = snap.status;
        this.switchTriggeredCount = snap.switchTriggeredCount;
        this.inWinTransition = false;
        return this.getState();
      }

      case "reset": {
        // BUG-08 (v1.0.0): resets board entities and moves, but forgets to clear undoStack!
        this.cores = deepClone(this.currentTemplate.cores);
        this.magnets = deepClone(this.currentTemplate.magnets);
        this.moves = 0;
        this.stars = 0;
        this.status = "playing";
        this.inWinTransition = false;
        this.loopGuardTripped = false;
        this.barrierBreached = false;
        this.switchTriggeredCount = 0;
        return this.getState();
      }

      case "trigger_win_frame_click": {
        // BUG-03 (v1.0.0): double settlement during win celebration frame!
        if (this.inWinTransition) {
          this._checkWin();
        }
        return this.getState();
      }

      case "resize": {
        // BUG-04 (v1.0.0): updates width/height/dpr metadata, but forgets to recompute originX/originY/hexSize!
        this.viewport.width = action.width;
        this.viewport.height = action.height;
        this.viewport.dpr = action.dpr || 1;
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
        // BUG-05 (v1.0.0): unguarded JSON.parse crashes boot on corrupted localStorage!
        try {
          const parsed = JSON.parse(action.rawJson);
          this.profile = parsed;
          this.bootStatus = "ok";
        } catch (err) {
          this.bootStatus = "crashed";
          this.lastError = err.name;
        }
        return this.getState();
      }

      case "rapid_move_burst": {
        // BUG-09 (v1.0.0): if dt_ms < 50, merges displacement vectors directly and skips intermediate switch checks!
        const moves = action.moves || [];
        if (moves.length >= 2 && (action.dt_ms ?? 30) < 50) {
          const core = this.getCore(moves[0].coreId);
          if (core) {
            this._pushUndo();
            let totalDq = 0;
            let totalDr = 0;
            for (const m of moves) {
              const d = HEX_DIRS[m.dir];
              if (d) {
                totalDq += d.dq;
                totalDr += d.dr;
              }
            }
            const nq = core.q + totalDq;
            const nr = core.r + totalDr;
            if (isInsideHexGrid(nq, nr, this.gridRadius) && !this.hasBarrierAt(nq, nr)) {
              core.q = nq;
              core.r = nr;
              this.moves += moves.length;
              this._checkSwitchesAt(core.q, core.r);
              this._checkWin();
            }
          }
          return this.getState();
        }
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
