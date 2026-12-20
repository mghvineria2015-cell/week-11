const canvas = document.querySelector("#hallway");
const ctx = canvas.getContext("2d");
const message = document.querySelector("#message");
const startButton = document.querySelector("#start-button");
const progressBar = document.querySelector("#progress-bar");
const progressText = document.querySelector("#progress-text");
const staminaBar = document.querySelector("#stamina-bar");
const staminaText = document.querySelector("#stamina-text");
const coinCountText = document.querySelector("#coin-count");
const warning = document.querySelector("#warning");
const viewLabel = document.querySelector("#view-label");
const obstacleMessage = document.querySelector("#obstacle-message");
const crouchButton = document.querySelector("#crouch-button");
const levelPicker = document.querySelector("#level-picker");
const levelTrigger = document.querySelector("#level-trigger");
const levelMenu = document.querySelector("#level-menu");
const skinPicker = document.querySelector("#skin-picker");
const skinTrigger = document.querySelector("#skin-trigger");
const skinMenu = document.querySelector("#skin-menu");
const skinPrice = document.querySelector("#skin-price");
const buySkinButton = document.querySelector("#buy-skin-button");

const skinCatalog = {
    common: { rarity: "COMMON", price: 3, color: "#e6c334", highlight: "#fff1a8" },
    rare: { rarity: "RARE", price: 6, color: "#3987d6", highlight: "#b6dcff" },
    epic: { rarity: "EPIC", price: 15, color: "#d83f43", highlight: "#ffb6b8" },
    mythic: { rarity: "MYTHIC", price: 20, color: "#2eaa68", highlight: "#b5f5ca" },
    legendary: { rarity: "LEGENDARY", price: 30, color: "#a04be4", highlight: "#f6d5ff", glitter: true }
};

const LANE_LIMIT = 1.3;
const LANE_MOVE_SPEED = 1.8;
const storedCoins = Number(
    localStorage.getItem("lastHallwayCoins") ?? localStorage.getItem("lastHallwayCoinsEarned")
);
const ownedSkinIds = new Set(
    (localStorage.getItem("lastHallwayOwnedSkins") || "")
        .split(",")
        .filter((skinId) => Object.keys(skinCatalog).includes(skinId))
);
const storedEquippedSkin = localStorage.getItem("lastHallwayEquippedSkin");
const keys = new Set();
function createObstacles(level) {
    if (level === 1) {
        return [
            { progress: 12, lane: 0, type: "jump", cleared: false },
            { progress: 25, lane: -1, type: "jump", cleared: false },
            { progress: 38, lane: 1, type: "jump", cleared: false },
            { progress: 51, lane: null, type: "crouch", cleared: false },
            { progress: 64, lane: 1, type: "jump", cleared: false },
            { progress: 77, lane: null, type: "crouch", cleared: false },
            { progress: 90, lane: 0, type: "jump", cleared: false }
        ];
    }

    const obstacleCounts = [7, 10, 14, 18, 24];
    const count = obstacleCounts[level - 1] || obstacleCounts[0];
    const spacing = 78 / (count - 1);
    const lanes = [-1, 0, 1];
    const levelObstacles = [];

    for (let index = 0; index < count; index++) {
        const crouchRequired = (index + 1) % 4 === 0;
        levelObstacles.push({
            progress: 12 + index * spacing,
            lane: crouchRequired ? null : lanes[(index + level) % lanes.length],
            type: crouchRequired ? "crouch" : "jump",
            cleared: false
        });
    }
    return levelObstacles;
}

function createCoins(level) {
    const levelObstacles = createObstacles(level);
    const coinLanes = [-0.2, 0, 0.2];
    const coins = [];
    const gapCount = levelObstacles.length - 1;

    for (let index = 0; index < 6; index++) {
        const gapIndex = Math.floor((index + 0.5) * gapCount / 6);
        const before = levelObstacles[gapIndex];
        const after = levelObstacles[gapIndex + 1];
        coins.push({
            progress: (before.progress + after.progress) / 2,
            lane: coinLanes[(index + level) % coinLanes.length],
            collected: false
        });
    }
    return coins;
}

let obstacles = createObstacles(1);
let coins = createCoins(1);
const game = {
    mode: "title",
    progress: 0,
    stamina: 100,
    distance: 18,
    time: 0,
    lastFrame: 0,
    cameraShift: 0,
    lane: 0,
    jumpTimer: 0,
    crouching: false,
    stumble: 0,
    toastTimer: 0,
    toastText: "",
    doorTimer: 0,
    selectedLevel: 1,
    selectedSkinId: ownedSkinIds.has(storedEquippedSkin) ? storedEquippedSkin : null,
    pendingSkinId: null,
    coinsCollected: 0,
    coins: Number.isSafeInteger(storedCoins) && storedCoins >= 0 ? storedCoins : 0
};

function resizeCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function polygon(points, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.closePath();
    ctx.fill();
}

function drawFigure(width, horizon, danger, time, lookingBack) {
    const scale = 0.54 + danger * 0.45;
    const baseY = horizon + danger * window.innerHeight * 0.49;
    const centerX = width * 0.5 + Math.sin(time * 1.7) * (2 + danger * 5);
    const figureHeight = window.innerHeight * 0.52;
    const sway = Math.sin(time * 3.2) * 2.5 * scale;

    ctx.save();
    ctx.translate(centerX, baseY);
    ctx.scale(scale, scale);
    ctx.rotate(0.035 + Math.sin(time * 0.8) * 0.025);
    ctx.shadowColor = "rgba(0, 0, 0, .9)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#030405";

    ctx.beginPath();
    ctx.ellipse(0, -figureHeight * 0.88, figureHeight * 0.105, figureHeight * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(205, 43, 31, ${lookingBack ? 0.9 + Math.sin(time * 4) * 0.08 : 0.7 + Math.sin(time * 4) * 0.15})`;
    ctx.shadowColor = "rgba(210, 35, 22, .9)";
    ctx.shadowBlur = figureHeight * (lookingBack ? 0.09 : 0.05);
    ctx.beginPath();
    ctx.ellipse(-figureHeight * 0.04, -figureHeight * 0.9, figureHeight * 0.012, figureHeight * 0.009, 0, 0, Math.PI * 2);
    ctx.ellipse(figureHeight * 0.04, -figureHeight * 0.9, figureHeight * 0.012, figureHeight * 0.009, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    polygon([
        [-figureHeight * 0.085, -figureHeight * 0.76],
        [figureHeight * 0.085, -figureHeight * 0.76],
        [figureHeight * 0.14, -figureHeight * 0.34],
        [figureHeight * 0.095, -figureHeight * 0.03],
        [-figureHeight * 0.1, -figureHeight * 0.03],
        [-figureHeight * 0.15, -figureHeight * 0.36]
    ], "#040506");

    ctx.lineWidth = figureHeight * 0.055;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#030405";
    ctx.beginPath();
    ctx.moveTo(-figureHeight * 0.1, -figureHeight * 0.68);
    ctx.quadraticCurveTo(-figureHeight * 0.24, -figureHeight * 0.38 + sway, -figureHeight * 0.18, -figureHeight * 0.08);
    ctx.moveTo(figureHeight * 0.1, -figureHeight * 0.68);
    ctx.quadraticCurveTo(figureHeight * 0.23, -figureHeight * 0.4 - sway, figureHeight * 0.19, -figureHeight * 0.1);
    ctx.moveTo(-figureHeight * 0.065, -figureHeight * 0.05);
    ctx.lineTo(-figureHeight * 0.12 + sway, 0);
    ctx.lineTo(-figureHeight * 0.17 + sway, figureHeight * 0.3);
    ctx.moveTo(figureHeight * 0.06, -figureHeight * 0.05);
    ctx.lineTo(figureHeight * 0.12 - sway, 0);
    ctx.lineTo(figureHeight * 0.16 - sway, figureHeight * 0.3);
    ctx.stroke();
    ctx.restore();
}

function drawSurvivor(width, height, time) {
    const running = keys.has("w") || keys.has("arrowup");
    const jumpProgress = game.jumpTimer > 0 ? 1 - game.jumpTimer / 0.72 : 0;
    const jumpLift = Math.sin(jumpProgress * Math.PI) * height * 0.12;
    const bodyHeight = height * (game.crouching ? 0.17 : 0.24);
    const baseY = height * 0.91 - jumpLift;
    const centerX = width * 0.5 + game.lane * width * 0.34 + (running ? Math.sin(time * 13) * height * 0.005 : 0);
    const stride = running ? Math.sin(time * 13) * 0.27 : 0;
    const bob = running ? Math.abs(Math.sin(time * 13)) * bodyHeight * 0.04 : 0;
    const skin = game.selectedSkinId ? skinCatalog[game.selectedSkinId] : null;
    const stickColor = skin ? skin.color : "#a7abad";
    const highlight = skin ? skin.highlight : "#e4e6e7";

    ctx.save();
    ctx.translate(centerX, baseY - bob);
    ctx.shadowColor = "rgba(0, 0, 0, .9)";
    ctx.shadowBlur = bodyHeight * 0.18;
    ctx.fillStyle = "rgba(0, 0, 0, .68)";
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyHeight * 0.24, bodyHeight * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.shadowColor = skin ? `${skin.color}99` : "rgba(204, 214, 216, .5)";
    ctx.shadowBlur = bodyHeight * 0.07;
    ctx.fillStyle = stickColor;
    ctx.strokeStyle = highlight;
    ctx.lineWidth = Math.max(2, bodyHeight * 0.045);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.ellipse(0, -bodyHeight * 0.88, bodyHeight * 0.075, bodyHeight * 0.085, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.lineWidth = Math.max(2, bodyHeight * 0.04);
    ctx.strokeStyle = stickColor;
    ctx.beginPath();
    ctx.moveTo(0, -bodyHeight * 0.79);
    ctx.lineTo(0, -bodyHeight * 0.71);
    ctx.lineTo(0, -bodyHeight * 0.3);
    ctx.moveTo(-bodyHeight * 0.035, -bodyHeight * 0.69);
    ctx.lineTo(-bodyHeight * (0.16 + stride), -bodyHeight * 0.48);
    ctx.lineTo(-bodyHeight * (0.12 - stride), -bodyHeight * 0.29);
    ctx.moveTo(bodyHeight * 0.035, -bodyHeight * 0.69);
    ctx.lineTo(bodyHeight * (0.16 - stride), -bodyHeight * 0.48);
    ctx.lineTo(bodyHeight * (0.12 + stride), -bodyHeight * 0.29);
    ctx.moveTo(0, -bodyHeight * 0.3);
    ctx.lineTo(-bodyHeight * (0.1 + stride), -bodyHeight * 0.13);
    ctx.lineTo(-bodyHeight * (0.12 + stride), 0);
    ctx.moveTo(0, -bodyHeight * 0.3);
    ctx.lineTo(bodyHeight * (0.1 + stride), -bodyHeight * 0.13);
    ctx.lineTo(bodyHeight * (0.12 + stride), 0);
    ctx.stroke();

    if (skin && skin.glitter) {
        const sparkles = [
            [-0.06, -0.66],
            [0.05, -0.59],
            [-0.02, -0.5],
            [0.07, -0.42],
            [-0.07, -0.38]
        ];
        ctx.shadowColor = "#e7b5ff";
        ctx.shadowBlur = bodyHeight * 0.035;
        ctx.fillStyle = "#fff2ff";
        for (let index = 0; index < sparkles.length; index++) {
            const twinkle = 0.35 + (Math.sin(time * 6 + index * 2) + 1) * 0.3;
            const x = sparkles[index][0] * bodyHeight;
            const y = sparkles[index][1] * bodyHeight;
            const size = bodyHeight * 0.012 * twinkle;
            ctx.globalAlpha = twinkle;
            ctx.beginPath();
            ctx.moveTo(x, y - size);
            ctx.lineTo(x + size * 0.45, y);
            ctx.lineTo(x, y + size);
            ctx.lineTo(x - size * 0.45, y);
            ctx.closePath();
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }
    ctx.restore();
}

function drawExitDoor(width, height, openFraction, time) {
    const doorWidth = Math.min(width * 0.34, 300);
    const doorHeight = height * 0.68;
    const left = width * 0.5 - doorWidth * 0.5;
    const top = height * 0.15;
    const light = ctx.createLinearGradient(left, top, left + doorWidth, top + doorHeight);
    light.addColorStop(0, `rgba(218, 183, 122, ${openFraction * 0.34})`);
    light.addColorStop(1, `rgba(255, 224, 161, ${openFraction * 0.75})`);

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, .9)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "#24221d";
    ctx.fillRect(left - 12, top - 12, doorWidth + 24, doorHeight + 20);
    ctx.fillStyle = "#080909";
    ctx.fillRect(left, top, doorWidth, doorHeight);
    ctx.fillStyle = light;
    ctx.fillRect(left, top, doorWidth, doorHeight);

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#625747";
    ctx.fillRect(left - 11, top - 11, 11, doorHeight + 20);
    ctx.fillRect(left + doorWidth, top - 11, 11, doorHeight + 20);
    ctx.fillRect(left - 11, top - 11, doorWidth + 22, 11);

    const leafWidth = doorWidth * (1 - openFraction);
    const leafLeft = left + doorWidth - leafWidth;
    ctx.fillStyle = "#29251f";
    ctx.fillRect(leafLeft, top, leafWidth, doorHeight);
    if (leafWidth > 2) {
        ctx.strokeStyle = "#514637";
        ctx.lineWidth = 2;
        ctx.strokeRect(leafLeft + leafWidth * 0.12, top + doorHeight * 0.08, leafWidth * 0.76, doorHeight * 0.38);
        ctx.strokeRect(leafLeft + leafWidth * 0.12, top + doorHeight * 0.52, leafWidth * 0.76, doorHeight * 0.4);
        ctx.fillStyle = "#aa9060";
        ctx.beginPath();
        ctx.arc(leafLeft + leafWidth * 0.82, top + doorHeight * 0.52, Math.max(2, doorWidth * 0.012), 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.font = "500 11px monospace";
    ctx.fillStyle = `rgba(195, 59, 43, ${0.72 + Math.sin(time * 2) * 0.12})`;
    ctx.shadowColor = "rgba(190, 41, 28, .8)";
    ctx.shadowBlur = 10;
    ctx.fillText("EXIT", width * 0.5, top - 24);
    ctx.restore();
}

function getDoorOpenFraction() {
    if (game.mode !== "doorOpening") {
        return 0;
    }

    const openingDuration = 0.65;
    const holdDuration = 1.1;
    const closingDuration = 0.8;
    const closingStarts = openingDuration + holdDuration;
    if (game.doorTimer < openingDuration) {
        const progress = game.doorTimer / openingDuration;
        return progress * progress * (3 - 2 * progress);
    }
    if (game.doorTimer < closingStarts) {
        return 1;
    }

    const progress = Math.min(1, (game.doorTimer - closingStarts) / closingDuration);
    const eased = progress * progress * (3 - 2 * progress);
    return 1 - eased;
}

function isLookingBack() {
    return keys.has("s") || keys.has("arrowdown");
}

function updateButtonAvailability() {
    const lookingBack = isLookingBack();
    for (const button of document.querySelectorAll("button")) {
        button.disabled = lookingBack
            || (button.id === "crouch-button" && game.mode !== "playing")
            || (button.id === "buy-skin-button" && !canUseSelectedSkin());
    }
}

function canUseSelectedSkin() {
    if (!game.pendingSkinId) {
        return false;
    }

    if (ownedSkinIds.has(game.pendingSkinId)) {
        return game.selectedSkinId !== game.pendingSkinId;
    }

    return game.coins >= skinCatalog[game.pendingSkinId].price;
}

function updateSkinPurchaseUi() {
    const skinId = game.pendingSkinId;
    if (!skinId) {
        skinPrice.hidden = true;
        buySkinButton.hidden = true;
        return;
    }

    const skin = skinCatalog[skinId];
    const owned = ownedSkinIds.has(skinId);
    skinPrice.hidden = false;
    buySkinButton.hidden = false;

    if (owned) {
        skinPrice.textContent = `${skin.rarity} SKIN ${game.selectedSkinId === skinId ? "EQUIPPED" : "OWNED"}`;
        buySkinButton.textContent = game.selectedSkinId === skinId ? "EQUIPPED" : "WEAR";
    } else {
        const coinsNeeded = Math.max(0, skin.price - game.coins);
        skinPrice.textContent = coinsNeeded > 0
            ? `${skin.rarity} · ${skin.price} COINS · NEED ${coinsNeeded} MORE`
            : `${skin.rarity} · ${skin.price} COINS`;
        buySkinButton.textContent = "BUY";
    }
    buySkinButton.disabled = isLookingBack() || !canUseSelectedSkin();
}

function updateCoinWallet() {
    for (const coinWallet of document.querySelectorAll(".coin-wallet")) {
        coinWallet.textContent = `COINS ${game.coins}`;
    }
    updateSkinPurchaseUi();
}

function savePlayerProgress() {
    localStorage.setItem("lastHallwayCoins", String(game.coins));
    localStorage.setItem("lastHallwayOwnedSkins", Array.from(ownedSkinIds).join(","));
    if (game.selectedSkinId) {
        localStorage.setItem("lastHallwayEquippedSkin", game.selectedSkinId);
    } else {
        localStorage.removeItem("lastHallwayEquippedSkin");
    }
}

function closeLevelMenu() {
    levelMenu.hidden = true;
    levelTrigger.setAttribute("aria-expanded", "false");
    levelPicker.classList.remove("open");
}

function closeSkinMenu() {
    skinMenu.hidden = true;
    skinTrigger.setAttribute("aria-expanded", "false");
    skinPicker.classList.remove("open");
}

function updateLevelPickerVisibility() {
    const canChooseLevel = game.mode === "title" || game.mode === "lost" || game.mode === "won";
    levelPicker.hidden = !canChooseLevel;
    skinPicker.hidden = !canChooseLevel;
    if (!canChooseLevel) {
        closeLevelMenu();
        closeSkinMenu();
    }
    updateButtonAvailability();
}

function updateCrouchButton() {
    crouchButton.classList.toggle("active", game.crouching);
    crouchButton.setAttribute("aria-pressed", String(game.crouching));
    crouchButton.textContent = game.crouching ? "STAND UP" : "CROUCH";
    crouchButton.disabled = game.mode !== "playing" || isLookingBack();
}

function drawObstacles(width, horizon, vanishingX) {
    for (const obstacle of obstacles) {
        const remaining = obstacle.progress - game.progress;
        if (obstacle.cleared || remaining < 0 || remaining > 14) {
            continue;
        }

        const depth = 1 - remaining / 14;
        const centerX = vanishingX + (obstacle.lane || 0) * width * 0.34 * depth;

        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, .8)";
        if (obstacle.type === "crouch") {
            const span = width * (0.06 + depth * 0.78);
            const beamY = horizon + depth * depth * (window.innerHeight - horizon) * 0.48;
            const beamHeight = window.innerHeight * (0.012 + depth * 0.04);
            ctx.shadowBlur = beamHeight;
            ctx.fillStyle = "#272622";
            ctx.fillRect(centerX - span * 0.5, beamY + beamHeight, span * 0.09, beamHeight * 4);
            ctx.fillRect(centerX + span * 0.41, beamY + beamHeight, span * 0.09, beamHeight * 4);
            ctx.fillStyle = "#6b5942";
            ctx.fillRect(centerX - span * 0.5, beamY, span, beamHeight);
            ctx.fillStyle = "#bd4c39";
            ctx.fillRect(centerX - span * 0.5, beamY + beamHeight * 0.68, span, Math.max(2, beamHeight * 0.16));
        } else {
            const baseY = horizon + depth * depth * (window.innerHeight - horizon) * 0.88;
            const size = window.innerHeight * (0.02 + depth * 0.19);
            ctx.translate(centerX, baseY);
            ctx.shadowBlur = size * 0.4;
            polygon([
                [-size * 0.72, -size * 0.8],
                [size * 0.24, -size * 1.16],
                [size * 0.8, -size * 0.84],
                [-size * 0.12, -size * 0.5]
            ], "#625541");
            polygon([
                [-size * 0.72, -size * 0.8],
                [-size * 0.12, -size * 0.5],
                [-size * 0.12, 0],
                [-size * 0.72, -size * 0.22]
            ], "#30291f");
            polygon([
                [-size * 0.12, -size * 0.5],
                [size * 0.8, -size * 0.84],
                [size * 0.8, -size * 0.22],
                [-size * 0.12, 0]
            ], "#453b2c");
            ctx.strokeStyle = "rgba(177, 69, 48, .8)";
            ctx.lineWidth = Math.max(1, size * 0.025);
            ctx.beginPath();
            ctx.moveTo(-size * 0.62, -size * 0.27);
            ctx.lineTo(-size * 0.12, -size * 0.08);
            ctx.lineTo(size * 0.7, -size * 0.37);
            ctx.stroke();
        }
        ctx.restore();
    }
}

function drawCoins(width, horizon, vanishingX, time) {
    for (const coin of coins) {
        const remaining = coin.progress - game.progress;
        if (coin.collected || remaining < 0 || remaining > 14) {
            continue;
        }

        const depth = 1 - remaining / 14;
        const radius = window.innerHeight * (0.01 + depth * 0.022);
        const centerX = vanishingX + coin.lane * width * 0.34 * depth;
        const centerY = horizon
            + depth * depth * (window.innerHeight - horizon) * 0.68
            - Math.sin(time * 4 + coin.progress) * radius * 0.14;

        ctx.save();
        ctx.shadowColor = "rgba(255, 195, 53, .9)";
        ctx.shadowBlur = radius * 1.4;
        const gold = ctx.createRadialGradient(
            centerX - radius * 0.3,
            centerY - radius * 0.35,
            radius * 0.08,
            centerX,
            centerY,
            radius
        );
        gold.addColorStop(0, "#fff1a6");
        gold.addColorStop(0.55, "#e5b844");
        gold.addColorStop(1, "#9d671d");
        ctx.fillStyle = gold;
        ctx.beginPath();
        ctx.ellipse(centerX, centerY, radius * 0.75, radius, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#fff0a0";
        ctx.lineWidth = Math.max(1, radius * 0.12);
        ctx.beginPath();
        ctx.ellipse(centerX, centerY, radius * 0.48, radius * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}

function drawHallway(time) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const horizon = height * 0.37;
    const lookingBack = isLookingBack();
    const jumpProgress = game.jumpTimer > 0 ? 1 - game.jumpTimer / 0.72 : 0;
    const jumpHeight = Math.sin(jumpProgress * Math.PI) * height * 0.055;
    const crouchHeight = game.crouching ? height * 0.085 : 0;
    const shift = game.cameraShift * width * 0.12;
    const flicker = Math.sin(time * 2.3) > 0.994 ? 0.15 : 1;
    const vanishingX = width * 0.5 + shift;
    const leftTop = width * 0.28 + shift * 0.3;
    const rightTop = width * 0.72 + shift * 0.3;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#090b0e";
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(0, jumpHeight - crouchHeight);

    polygon([[0, 0], [width, 0], [rightTop, horizon], [leftTop, horizon]], "#111317");
    polygon([[0, 0], [leftTop, horizon], [leftTop, height], [0, height]], "#17181a");
    polygon([[width, 0], [rightTop, horizon], [rightTop, height], [width, height]], "#121416");

    const floor = ctx.createLinearGradient(0, horizon, 0, height);
    floor.addColorStop(0, "#292724");
    floor.addColorStop(0.35, "#181817");
    floor.addColorStop(1, "#08090a");
    polygon([[leftTop, horizon], [rightTop, horizon], [width * 1.2, height], [-width * 0.2, height]], floor);

    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
        const depth = ((i / 7 + (time * 0.095) % 1) % 1);
        const y = horizon + (depth * depth) * (height - horizon);
        const inset = depth * width * 0.44;
        ctx.strokeStyle = `rgba(174, 160, 130, ${0.025 + depth * 0.09})`;
        ctx.beginPath();
        ctx.moveTo(width * 0.5 - inset, y);
        ctx.lineTo(width * 0.5 + inset, y);
        ctx.stroke();
    }

    for (let side = 0; side < 2; side++) {
        const xTop = side === 0 ? leftTop : rightTop;
        const xBottom = side === 0 ? 0 : width;
        for (let i = 0; i < 5; i++) {
            const depth = (i + 1) / 5;
            const y = horizon + depth * depth * (height - horizon);
            const x1 = vanishingX + (xTop - vanishingX) * depth;
            const x2 = width * 0.5 + (xBottom - width * 0.5) * depth;
            ctx.strokeStyle = `rgba(190, 183, 166, ${0.025 + depth * 0.045})`;
            ctx.beginPath();
            ctx.moveTo(x1, y);
            ctx.lineTo(x2, y);
            ctx.stroke();
        }
    }

    const glow = ctx.createRadialGradient(vanishingX, horizon * 0.92, 0, vanishingX, horizon, width * 0.42);
    glow.addColorStop(0, `rgba(190, 179, 150, ${0.16 * flicker})`);
    glow.addColorStop(0.16, `rgba(155, 151, 137, ${0.06 * flicker})`);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    const danger = Math.max(0, Math.min(1, 1 - game.distance / 18));
    const atDoor = game.mode === "atExit" || game.mode === "doorOpening" || game.mode === "won";
    if (atDoor && (!lookingBack || game.mode === "won")) {
        drawExitDoor(width, height, getDoorOpenFraction(), time);
    } else if (lookingBack && game.mode !== "title" && game.mode !== "won") {
        drawFigure(width, horizon, Math.max(danger, 0.42), time, lookingBack);
    }

    if (!lookingBack && game.mode === "playing") {
        drawObstacles(width, horizon, vanishingX);
        drawCoins(width, horizon, vanishingX, time);
    }

    if (game.mode === "playing" && danger > 0.45) {
        const amount = (danger - 0.45) * 12;
        ctx.fillStyle = `rgba(115, 18, 12, ${amount * (0.25 + Math.sin(time * 9) * 0.08)})`;
        ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
    if (game.mode === "playing" || game.mode === "atExit" || game.mode === "doorOpening") {
        drawSurvivor(width, height, time);
    }
    viewLabel.classList.toggle("visible", lookingBack && game.mode === "playing");
}

function updateHud() {
    const progress = Math.min(100, Math.floor(game.progress));
    const stamina = Math.max(0, Math.floor(game.stamina));
    progressBar.style.width = `${progress}%`;
    progressText.textContent = `${progress}%`;
    staminaBar.style.width = `${stamina}%`;
    staminaText.textContent = `${stamina}%`;
    coinCountText.textContent = `COINS ${game.coinsCollected}/6`;
    warning.classList.toggle("visible", game.distance < 9 && game.mode === "playing");
    const upcoming = obstacles.find((obstacle) => (
        !obstacle.cleared
        && obstacle.progress >= game.progress
        && obstacle.progress - game.progress <= 9
    ));
    if (game.toastTimer > 0) {
        obstacleMessage.textContent = game.toastText;
    } else if (upcoming && upcoming.type === "crouch") {
        obstacleMessage.textContent = game.crouching ? "STAY LOW" : "CROUCH UNDER IT";
    } else if (upcoming) {
        obstacleMessage.textContent = "JUMP OVER IT OR MOVE ASIDE";
    } else {
        obstacleMessage.textContent = "";
    }
    obstacleMessage.classList.toggle("visible", game.mode === "playing" && Boolean(obstacleMessage.textContent));
    updateCrouchButton();
}

function finish(won) {
    game.mode = won ? "won" : "lost";
    game.crouching = false;
    document.body.classList.remove("playing");
    keys.clear();
    updateCrouchButton();
    message.classList.remove("hidden");
    message.innerHTML = won
        ? '<p class="eyebrow">YOU MADE IT OUT</p><h1>THE DOOR</h1><p class="intro">The door swung shut behind you. For now, you\'re safe.</p><div id="coin-wallet" class="coin-wallet" aria-live="polite"></div><button id="start-button" type="button">PLAY AGAIN</button><button id="home-button" class="home-button" type="button">GO BACK TO HOME SCREEN</button>'
        : '<p class="eyebrow">TOO LATE</p><h1>IT FOUND YOU</h1><p class="intro">Keep moving. Sprint when you need to make space.</p><div id="coin-wallet" class="coin-wallet" aria-live="polite"></div><button id="start-button" type="button">TRY AGAIN</button><button id="home-button" class="home-button" type="button">GO BACK TO HOME SCREEN</button>';
    updateCoinWallet();
    document.querySelector("#start-button").addEventListener("click", startGame);
    document.querySelector("#home-button").addEventListener("click", () => window.location.reload());
    updateLevelPickerVisibility();
    updateButtonAvailability();
}

function arriveAtExit() {
    game.mode = "atExit";
    game.progress = 100;
    game.jumpTimer = 0;
    game.crouching = false;
    keys.clear();
    document.body.classList.remove("playing");
    updateCrouchButton();
    updateHud();
    message.classList.remove("hidden");
    message.innerHTML = '<p class="eyebrow">YOU FOUND THE EXIT</p><h1>THE DOOR</h1><p class="intro">The hallway ends here. Open it before the thing catches up.</p><div id="coin-wallet" class="coin-wallet" aria-live="polite"></div><button id="open-door" type="button">OPEN THE DOOR</button>';
    updateCoinWallet();
    document.querySelector("#open-door").addEventListener("click", () => {
        game.mode = "doorOpening";
        game.doorTimer = 0;
        keys.clear();
        message.classList.add("hidden");
        updateLevelPickerVisibility();
    });
    updateLevelPickerVisibility();
}

function startGame() {
    game.mode = "playing";
    game.progress = 0;
    game.stamina = 100;
    game.distance = 22 - (game.selectedLevel - 1) * 2;
    game.time = 0;
    game.lastFrame = 0;
    game.cameraShift = 0;
    game.lane = 0;
    game.jumpTimer = 0;
    game.crouching = false;
    game.stumble = 0;
    game.toastTimer = 0;
    game.toastText = "";
    game.doorTimer = 0;
    obstacles = createObstacles(game.selectedLevel);
    coins = createCoins(game.selectedLevel);
    game.coinsCollected = 0;
    message.classList.add("hidden");
    document.body.classList.add("playing");
    keys.clear();
    updateHud();
    updateLevelPickerVisibility();
}

function frame(timestamp) {
    const delta = game.lastFrame ? Math.min((timestamp - game.lastFrame) / 1000, 0.05) : 0;
    game.lastFrame = timestamp;
    game.time += delta;

    const running = keys.has("w") || keys.has("arrowup");
    const sprinting = running && keys.has("shift");
    const canSprint = sprinting && game.stamina > 0;
    if (game.mode === "playing") {
        const movingLeft = keys.has("a") || keys.has("arrowleft");
        const movingRight = keys.has("d") || keys.has("arrowright");
        const direction = Number(movingRight) - Number(movingLeft);
        game.lane = Math.max(-LANE_LIMIT, Math.min(LANE_LIMIT, game.lane + direction * LANE_MOVE_SPEED * delta));
    }
    game.cameraShift += (game.lane * 0.9 - game.cameraShift) * Math.min(delta * 6, 1);
    game.jumpTimer = Math.max(0, game.jumpTimer - delta);
    game.stumble = Math.max(0, game.stumble - delta);
    game.toastTimer = Math.max(0, game.toastTimer - delta);

    if (game.mode === "playing") {
        const previousProgress = game.progress;
        if (running) {
            const pace = game.stumble > 0 ? 0.05 : game.crouching ? 1.25 : canSprint ? 3.6 : 2.24;
            game.progress += pace * delta;
            game.distance += game.stumble > 0
                ? -0.22 * delta
                : game.crouching
                    ? -0.08 * delta
                    : canSprint
                    ? 0.56 * delta
                        : 0.3 * delta;
        } else {
            game.distance -= 0.62 * delta;
        }

        for (const coin of coins) {
            if (coin.collected || previousProgress >= coin.progress || game.progress < coin.progress) {
                continue;
            }

            coin.collected = true;
            if (Math.abs(game.lane - coin.lane) <= 0.18) {
                game.coinsCollected++;
                game.coins++;
                savePlayerProgress();
                updateCoinWallet();
            }
        }

        for (const obstacle of obstacles) {
            if (obstacle.cleared || game.progress < obstacle.progress) {
                continue;
            }

            obstacle.cleared = true;
            const occupiesLane = obstacle.lane === null
                || Math.abs(game.lane - obstacle.lane) <= 0.25;
            if (previousProgress >= obstacle.progress || !occupiesLane) {
                continue;
            }

            const cleared = obstacle.type === "crouch"
                ? game.crouching
                : obstacle.type === "jump" && game.jumpTimer > 0;
            if (cleared) {
                game.distance += 1.5;
            } else {
                game.distance -= 4;
                game.progress = Math.max(0, game.progress - 2);
                game.stumble = 2.2;
                game.toastText = "YOU STUMBLED!";
                game.toastTimer = 1.2;
            }
        }

        if (canSprint) {
            game.stamina = Math.max(0, game.stamina - 27 * delta);
        } else {
            game.stamina = Math.min(100, game.stamina + 15 * delta);
        }

        updateHud();
        if (game.progress >= 100) {
            arriveAtExit();
        } else if (game.distance <= 2) {
            finish(false);
        }
    } else if (game.mode === "doorOpening") {
        game.doorTimer += delta;
        if (game.doorTimer >= 2.55) {
            finish(true);
        }
    }

    drawHallway(game.time);
    requestAnimationFrame(frame);
}

window.addEventListener("resize", resizeCanvas);
window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)
        || (key === " " && event.target !== crouchButton)) {
        event.preventDefault();
    }
    if (key === "escape") {
        closeLevelMenu();
        closeSkinMenu();
    }
    keys.add(key);
    updateButtonAvailability();
    if (!event.repeat && game.mode === "playing") {
        if (key === "c") {
            game.crouching = !game.crouching;
            updateHud();
        } else if (key === " " && game.jumpTimer === 0 && !game.crouching && event.target !== crouchButton) {
            game.jumpTimer = 0.72;
        }
    }
});
window.addEventListener("keyup", (event) => {
    keys.delete(event.key.toLowerCase());
    updateButtonAvailability();
});
window.addEventListener("blur", () => {
    keys.clear();
    updateButtonAvailability();
});
document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        keys.clear();
        updateButtonAvailability();
    }
});
startButton.addEventListener("click", startGame);
crouchButton.addEventListener("click", () => {
    if (game.mode === "playing") {
        game.crouching = !game.crouching;
        updateHud();
    }
});
levelTrigger.addEventListener("click", () => {
    const opening = levelMenu.hidden;
    if (opening) {
        closeSkinMenu();
    }
    levelMenu.hidden = !opening;
    levelTrigger.setAttribute("aria-expanded", String(!levelMenu.hidden));
    levelPicker.classList.toggle("open", !levelMenu.hidden);
});
for (const option of document.querySelectorAll(".level-option")) {
    option.addEventListener("click", () => {
        game.selectedLevel = Number(option.dataset.level);
        levelTrigger.textContent = option.textContent;
        for (const levelOption of document.querySelectorAll(".level-option")) {
            levelOption.setAttribute("aria-pressed", String(levelOption === option));
        }
        closeLevelMenu();
    });
}
skinTrigger.addEventListener("click", () => {
    const opening = skinMenu.hidden;
    if (opening) {
        closeLevelMenu();
    }
    skinMenu.hidden = !opening;
    skinTrigger.setAttribute("aria-expanded", String(!skinMenu.hidden));
    skinPicker.classList.toggle("open", !skinMenu.hidden);
});
for (const option of document.querySelectorAll(".skin-option")) {
    option.addEventListener("click", () => {
        game.pendingSkinId = option.dataset.skin;
        for (const skinOption of document.querySelectorAll(".skin-option")) {
            skinOption.setAttribute("aria-pressed", String(skinOption === option));
        }
        updateSkinPurchaseUi();
    });
}
buySkinButton.addEventListener("click", () => {
    const skinId = game.pendingSkinId;
    if (!skinId) {
        return;
    }

    if (!ownedSkinIds.has(skinId)) {
        const skin = skinCatalog[skinId];
        if (game.coins < skin.price) {
            updateSkinPurchaseUi();
            return;
        }

        game.coins -= skin.price;
        ownedSkinIds.add(skinId);
    }

    game.selectedSkinId = skinId;
    savePlayerProgress();
    updateCoinWallet();
});
document.addEventListener("click", (event) => {
    if (!levelPicker.contains(event.target)) {
        closeLevelMenu();
    }
    if (!skinPicker.contains(event.target)) {
        closeSkinMenu();
    }
});

resizeCanvas();
updateLevelPickerVisibility();
updateCoinWallet();
requestAnimationFrame(frame);
