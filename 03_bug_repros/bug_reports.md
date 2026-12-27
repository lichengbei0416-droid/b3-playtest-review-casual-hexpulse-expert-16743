# 03 确定性边界 Bug 复现报告集（12 条）

- **双版本验证闭环**：全部 12 条 Bug 均在 `04_verification_anchor/builds/v1.0.0/` 100% 确定性复现 `actual_state`，并在 `v1.1.0/` 100% 回归通过 `expected_state`。
- **自动化验证脚本**：`node 04_verification_anchor/verify_review_pack.mjs --repro`

| 编号 | 严重度 | 发现版本 | 场景 | 种子 | 时间戳(ms) | 缺陷类别 | Bug 标题 | 修复版本 |
| :--- | :--- | :--- | :--- | :--- | ---: | :--- | :--- | :--- |
| `BUG-01` | `P0` | `v1.0.0` | `scene_04` | `HX-04-4390` | 33400 | `physics_deadlock` | 双异极磁铁等距同时拉扯同一铁核触发死锁循环 | `v1.1.0` |
| `BUG-02` | `P1` | `v1.0.0` | `scene_01` | `HX-01-4102` | 6200 | `state_underflow` | 第 0 步空栈连续撤回导致步数计数器下溢为负数 | `v1.1.0` |
| `BUG-03` | `P0` | `v1.0.0` | `scene_02` | `HX-02-4187` | 24150 | `double_settlement` | 通关过场动画帧内连点触发双结算与双倍加分 | `v1.1.0` |
| `BUG-04` | `P1` | `v1.0.0` | `scene_03` | `HX-03-4231` | 21500 | `viewport_hit_offset` | 视口缩放至移动端尺寸后未重算原点导致点击坐标偏移失灵 | `v1.1.0` |
| `BUG-05` | `P0` | `v1.0.0` | `scene_01` | `HX-01-4102` | 1200 | `storage_corruption` | localStorage 存档 JSON 损坏导致启动解析异常崩溃 | `v1.1.0` |
| `BUG-06` | `P1` | `v1.0.0` | `scene_05` | `HX-05-4455` | 28900 | `chain_push_oob` | 三核链推贴边时仅校验首格导致尾部核心 C3 越界飞出棋盘 | `v1.1.0` |
| `BUG-07` | `P1` | `v1.0.0` | `scene_06` | `HX-06-4518` | 31200 | `undo_state_desync` | 踩踏极性反转压板后撤回未能恢复目标磁铁原始极性 | `v1.1.0` |
| `BUG-08` | `P2` | `v1.0.0` | `scene_07` | `HX-07-4609` | 44100 | `reset_stack_leak` | 关卡重置未清空撤回栈导致重置后仍可撤回至旧状态 | `v1.1.0` |
| `BUG-09` | `P1` | `v1.0.0` | `scene_08` | `HX-08-4712` | 49500 | `input_coalescing_skip` | 30ms 高频连滑合并位移向量导致跳过中间 SW1 压板判定 | `v1.1.0` |
| `BUG-10` | `P2` | `v1.0.0` | `scene_09` | `HX-09-4826` | 54600 | `scoring_off_by_one` | 严格等于标准步 par_moves 通关被误判为 2 星而非 3 星 | `v1.1.0` |
| `BUG-11` | `P0` | `v1.0.0` | `scene_10` | `HX-10-4999` | 61800 | `barrier_collision_breach` | 磁脉冲斜向吸引忽略锁定屏障碰撞导致核心穿模落入屏障格 | `v1.1.0` |
| `BUG-12` | `P2` | `v1.0.0` | `scene_10` | `HX-10-4999` | 88400 | `cross_scene_state_leak` | 终关激活 x3 极性连击倍率后切回第 3 关发生跨关倍率状态泄露 | `v1.1.0` |

## 逐条复现步骤与操作序列

### BUG-01 [P0] 双异极磁铁等距同时拉扯同一铁核触发死锁循环
- **定位锚点**：`v1.0.0` / `scene_04` / 种子 `HX-04-4390` / 时间戳 `33400 ms` / 画像 `hardcore_puzzle`
- **代码定位**：`builds/v1.0.0/engine.js:case 'pulse' (oscillation loop hits 64-tick guard and sets status='deadlocked')`
- **复现步骤**：
  1. 加载 v1.0.0 并切换至 scene_04（种子 HX-04-4390），确认 M1(-2,0,N) 与 M2(2,0,S) 分别位于铁核 C1(0,0,IRON) 左右等距位置。
  2. 点击触发磁脉冲按钮（或按 Space）对 M1 执行脉冲吸引。
  3. 观察棋盘状态栏及引擎输出：v1.0.0 进入 64 轮拉扯振荡并触发 loopGuardTripped=true，状态变为 deadlocked，无法继续操作。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_04"}, {"type": "pulse", "magnetId": "M1"}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"status": "playing", "loopGuardTripped": false, "core_C1": {"q": 0, "r": 0}}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"status": "deadlocked", "loopGuardTripped": true, "core_C1": {"q": 0, "r": 0}}`
- **修复回归版本**：`v1.1.0`

### BUG-02 [P1] 第 0 步空栈连续撤回导致步数计数器下溢为负数
- **定位锚点**：`v1.0.0` / `scene_01` / 种子 `HX-01-4102` / 时间戳 `6200 ms` / 画像 `first_day_novice`
- **代码定位**：`builds/v1.0.0/engine.js:case 'undo' (decrements this.moves even when undoStack.length === 0)`
- **复现步骤**：
  1. 加载 v1.0.0 进入首关 scene_01（种子 HX-01-4102），此时 moves=0 且 undoStack 为空。
  2. 不执行任何移动，直接点击“撤回 (Z)”按钮一次。
  3. 观察顶部 HUD 步数计数：v1.0.0 显示为 -1 / 2（步数下溢）。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_01"}, {"type": "undo"}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"moves": 0, "undoStackLength": 0}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"moves": -1, "undoStackLength": 0}`
- **修复回归版本**：`v1.1.0`

### BUG-03 [P0] 通关过场动画帧内连点触发双结算与双倍加分
- **定位锚点**：`v1.0.0` / `scene_02` / 种子 `HX-02-4187` / 时间戳 `24150 ms` / 画像 `casual_light`
- **代码定位**：`builds/v1.0.0/engine.js:case 'trigger_win_frame_click' & _checkWin() (missing idempotent clearedLocked guard)`
- **复现步骤**：
  1. 加载 v1.0.0 进入 scene_02（种子 HX-02-4187），触发 M1 脉冲将 C1 拉入 (1,0) 目标槽进入通关过场帧（inWinTransition=true）。
  2. 在过场帧未切关前再次触发操作（trigger_win_frame_click）。
  3. 观察结算字段：clearedCount 异常变为 2，score 变为 2000。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_02"}, {"type": "pulse", "magnetId": "M1"}, {"type": "trigger_win_frame_click"}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"status": "won", "clearedCount": 1, "score": 1000}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"status": "won", "clearedCount": 2, "score": 2000}`
- **修复回归版本**：`v1.1.0`

### BUG-04 [P1] 视口缩放至移动端尺寸后未重算原点导致点击坐标偏移失灵
- **定位锚点**：`v1.0.0` / `scene_03` / 种子 `HX-03-4231` / 时间戳 `21500 ms` / 画像 `mobile_touch`
- **代码定位**：`builds/v1.0.0/engine.js:case 'resize' (updates width/height without recomputing originX/originY/hexSize)`
- **复现步骤**：
  1. 加载 v1.0.0 进入 scene_03（默认桌面视口 1280x720, dpr=1）。
  2. 将浏览器视口缩放至移动端竖屏 390x844 (dpr=2)。
  3. 点击新视口棋盘几何中心坐标 (195, 422)，观察命中结果：v1.0.0 因仍使用 (640,360) 旧原点导致 lastHitHex=null 脱靶。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_03"}, {"type": "resize", "width": 390, "height": 844, "dpr": 2}, {"type": "canvas_click", "clientX": 195, "clientY": 422}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"lastHitHex": {"q": 0, "r": 0}}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"lastHitHex": null}`
- **修复回归版本**：`v1.1.0`

### BUG-05 [P0] localStorage 存档 JSON 损坏导致启动解析异常崩溃
- **定位锚点**：`v1.0.0` / `scene_01` / 种子 `HX-01-4102` / 时间戳 `1200 ms` / 画像 `casual_light`
- **代码定位**：`builds/v1.0.0/engine.js:case 'load_storage' (sets bootStatus='crashed' without fallback profile recovery)`
- **复现步骤**：
  1. 向本地存档注入截断的损坏 JSON 字符串 '{corrupted_save: true'。
  2. 触发引擎存档加载流程 load_storage。
  3. 观察启动状态：v1.0.0 触发 SyntaxError 并将 bootStatus 置为 crashed，未降级恢复默认档案。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_01"}, {"type": "load_storage", "rawJson": "{corrupted_save: true"}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"bootStatus": "recovered_default", "lastError": null}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"bootStatus": "crashed", "lastError": "SyntaxError"}`
- **修复回归版本**：`v1.1.0`

### BUG-06 [P1] 三核链推贴边时仅校验首格导致尾部核心 C3 越界飞出棋盘
- **定位锚点**：`v1.0.0` / `scene_05` / 种子 `HX-05-4455` / 时间戳 `28900 ms` / 画像 `hardcore_puzzle`
- **代码定位**：`builds/v1.0.0/engine.js:case 'move' (checks isInsideHexGrid only on firstNextQ/R, omitting chain tail)`
- **复现步骤**：
  1. 加载 v1.0.0 进入 scene_05（半径 R=2，三个连续核心位于 C1(0,0)、C2(1,0)、C3(2,0)）。
  2. 选择 C1 并向东 (E) 推挤整条三核链。
  3. 观察棋盘与状态：C3 被推出边界至 (3,0)，outOfBoundsCount=1。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_05"}, {"type": "move", "coreId": "C1", "dir": "E"}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"outOfBoundsCount": 0, "core_C3": {"q": 2, "r": 0}}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"outOfBoundsCount": 1, "core_C3": {"q": 3, "r": 0}}`
- **修复回归版本**：`v1.1.0`

### BUG-07 [P1] 踩踏极性反转压板后撤回未能恢复目标磁铁原始极性
- **定位锚点**：`v1.0.0` / `scene_06` / 种子 `HX-06-4518` / 时间戳 `31200 ms` / 画像 `casual_light`
- **代码定位**：`builds/v1.0.0/engine.js:_pushUndo() (omits deep clone of magnets[] polarity state)`
- **复现步骤**：
  1. 加载 v1.0.0 进入 scene_06（初始 M1 极性为 N，C1 在 (-1,0)，压板 SW1 在 (0,0)）。
  2. 将 C1 向东 (E) 移至 (0,0) 触发 SW1，M1 极性翻转为 S。
  3. 点击撤回 (undo)：C1 退回 (-1,0)，但 M1 仍错误保持 S 极而非还原为 N 极。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_06"}, {"type": "move", "coreId": "C1", "dir": "E"}, {"type": "undo"}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"core_C1": {"q": -1, "r": 0}, "magnet_M1_polarity": "N"}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"core_C1": {"q": -1, "r": 0}, "magnet_M1_polarity": "S"}`
- **修复回归版本**：`v1.1.0`

### BUG-08 [P2] 关卡重置未清空撤回栈导致重置后仍可撤回至旧状态
- **定位锚点**：`v1.0.0` / `scene_07` / 种子 `HX-07-4609` / 时间戳 `44100 ms` / 画像 `first_day_novice`
- **代码定位**：`builds/v1.0.0/engine.js:case 'reset' (does not clear this.undoStack)`
- **复现步骤**：
  1. 加载 v1.0.0 进入 scene_07（C1 初始在 (-2,1)），向东 (E) 连续移动两步到 (0,1)（或移动一步后重置）。
  2. 执行移动一步至 (-1,1) 再移一步回 (-2,1) 压入 2 条撤回快照，随后点击重置 (reset)。
  3. 观察 undoStackLength 仍为 2，继续点击 undo 导致 C1 闪现至重置前坐标 (-1,1)。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_07"}, {"type": "move", "coreId": "C1", "dir": "E"}, {"type": "move", "coreId": "C1", "dir": "W"}, {"type": "reset"}, {"type": "undo"}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"undoStackLength": 0, "core_C1": {"q": -2, "r": 1}}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"undoStackLength": 1, "core_C1": {"q": -1, "r": 1}}`
- **修复回归版本**：`v1.1.0`

### BUG-09 [P1] 30ms 高频连滑合并位移向量导致跳过中间 SW1 压板判定
- **定位锚点**：`v1.0.0` / `scene_08` / 种子 `HX-08-4712` / 时间戳 `49500 ms` / 画像 `mobile_touch`
- **代码定位**：`builds/v1.0.0/engine.js:case 'rapid_move_burst' (coalesces vectors when dt_ms < 50, skipping intermediate hex switch)`
- **复现步骤**：
  1. 加载 v1.0.0 进入 scene_08（C1 在 (-1,0)，压板 SW1 在 (0,0)，目标磁铁 M1 初始极性 S）。
  2. 以 dt_ms=30 高频连续发送两步向东 (E) 移动（rapid_move_burst）。
  3. 观察结果：C1 直接跳至 (1,0)，switchTriggeredCount=0，M1 极性未反转为 N。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_08"}, {"type": "rapid_move_burst", "dt_ms": 30, "moves": [{"type": "move", "coreId": "C1", "dir": "E"}, {"type": "move", "coreId": "C1", "dir": "E"}]}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"core_C1": {"q": 1, "r": 0}, "switchTriggeredCount": 1, "magnet_M1_polarity": "N"}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"core_C1": {"q": 1, "r": 0}, "switchTriggeredCount": 0, "magnet_M1_polarity": "S"}`
- **修复回归版本**：`v1.1.0`

### BUG-10 [P2] 严格等于标准步 par_moves 通关被误判为 2 星而非 3 星
- **定位锚点**：`v1.0.0` / `scene_09` / 种子 `HX-09-4826` / 时间戳 `54600 ms` / 画像 `hardcore_puzzle`
- **代码定位**：`builds/v1.0.0/engine.js:_checkWin() (uses this.moves < this.parMoves instead of <=)`
- **复现步骤**：
  1. 加载 v1.0.0 进入 scene_09（par_moves=3，C1 位于 (-2,0)，目标槽位于 (1,0)）。
  2. 以理论最短路径连续向东 (E) 移动 3 步入槽通关。
  3. 检查结算星级：moves=3 等于 parMoves=3，但 v1.0.0 仅授予 2 星。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_09"}, {"type": "move", "coreId": "C1", "dir": "E"}, {"type": "move", "coreId": "C1", "dir": "E"}, {"type": "move", "coreId": "C1", "dir": "E"}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"status": "won", "moves": 3, "stars": 3}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"status": "won", "moves": 3, "stars": 2}`
- **修复回归版本**：`v1.1.0`

### BUG-11 [P0] 磁脉冲斜向吸引忽略锁定屏障碰撞导致核心穿模落入屏障格
- **定位锚点**：`v1.0.0` / `scene_10` / 种子 `HX-10-4999` / 时间戳 `61800 ms` / 画像 `hardcore_puzzle`
- **代码定位**：`builds/v1.0.0/engine.js:case 'pulse' (omits hasBarrierAt raycast and destination check)`
- **复现步骤**：
  1. 加载 v1.0.0 进入终关 scene_10（C1 在 (0,0)，锁定屏障在 (1,-1)，磁铁 M1 在 (2,-2)）。
  2. 对 M1 执行脉冲吸引（pulse）。
  3. 观察结果：C1 穿模进入 (1,-1) 锁定屏障格，barrierBreached=true。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_10"}, {"type": "pulse", "magnetId": "M1"}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"barrierBreached": false, "core_C1": {"q": 0, "r": 0}}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"barrierBreached": true, "core_C1": {"q": 1, "r": -1}}`
- **修复回归版本**：`v1.1.0`

### BUG-12 [P2] 终关激活 x3 极性连击倍率后切回第 3 关发生跨关倍率状态泄露
- **定位锚点**：`v1.0.0` / `scene_10` / 种子 `HX-10-4999` / 时间戳 `88400 ms` / 画像 `casual_light`
- **代码定位**：`builds/v1.0.0/engine.js:selectScene() (fails to reset this.bonusMultiplier = 1)`
- **复现步骤**：
  1. 加载 v1.0.0 进入 scene_10，将 C1 向西 (W) 移至 (-1,0) 触发 SW1 压板，使 bonusMultiplier 升至 3。
  2. 直接通过关卡选择器切换回 scene_03（select_scene）。
  3. 检查 scene_03 状态：bonusMultiplier 仍残留为 3 而非重置为 1。
- **确定性操作序列 (`input_sequence`)**：`[{"type": "select_scene", "sceneId": "scene_10"}, {"type": "move", "coreId": "C1", "dir": "W"}, {"type": "select_scene", "sceneId": "scene_03"}]`
- **预期状态 (`expected_state`, `v1.1.0`)**：`{"sceneId": "scene_03", "bonusMultiplier": 1}`
- **实际缺陷状态 (`actual_state`, `v1.0.0`)**：`{"sceneId": "scene_03", "bonusMultiplier": 3}`
- **修复回归版本**：`v1.1.0`
