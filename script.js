const canvas = document.querySelector("#hallway");
const ctx = canvas.getContext("2d");
const message = document.querySelector("#message");
const startButton = document.querySelector("#start-button");
const progressBar = document.querySelector("#progress-bar");
const progressText = document.querySelector("#progress-text");
const staminaBar = document.querySelector("#stamina-bar");
const staminaText = document.querySelector("#stamina-text");
const warning = document.querySelector("#warning");
const viewLabel = document.querySelector("#view-label");
const obstacleMessage = document.querySelector("#obstacle-message");

const keys = new Set();
const obstacles = [
    { progress: 12, lane: 0, cleared: false },
    { progress: 25, lane: -1, cleared: false },
    { progress: 38, lane: 1, cleared: false },
    { progress: 51, lane: 0, cleared: false },
    { progress: 64, lane: 1, cleared: false },
    { progress: 77, lane: -1, cleared: false },
    { progress: 90, lane: 0, cleared: false }
];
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
    stumble: 0,
    toastTimer: 0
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

function drawFigure(width, horizon, danger, time) {
    const scale = 0.13 + danger * 0.86;
    const baseY = horizon + danger * window.innerHeight * 0.49;
    const centerX = width * 0.5 + Math.sin(time * 1.7) * (2 + danger * 5);
    const figureHeight = window.innerHeight * 0.2;
    const sway = Math.sin(time * 3.2) * 2.5 * scale;

    ctx.save();
    ctx.translate(centerX, baseY);
    ctx.scale(scale, scale);
    ctx.shadowColor = "rgba(0, 0, 0, .9)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#030405";

    ctx.beginPath();
    ctx.ellipse(0, -figureHeight * 0.88, figureHeight * 0.105, figureHeight * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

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

function drawObstacles(width, horizon, vanishingX) {
    for (const obstacle of obstacles) {
        const remaining = obstacle.progress - game.progress;
        if (obstacle.cleared || remaining < 0 || remaining > 14) {
            continue;
        }

        const depth = 1 - remaining / 14;
        const centerX = vanishingX + obstacle.lane * width * 0.34 * depth;
        const baseY = horizon + depth * depth * (window.innerHeight - horizon) * 0.88;
        const size = window.innerHeight * (0.012 + depth * 0.105);

        ctx.save();
        ctx.translate(centerX, baseY);
        ctx.shadowColor = "rgba(0, 0, 0, .8)";
        ctx.shadowBlur = size * 0.35;
        polygon([
            [-size * 0.62, -size * 0.78],
            [size * 0.25, -size],
            [size * 0.7, -size * 0.78],
            [-size * 0.1, -size * 0.55]
        ], "#51483a");
        polygon([
            [-size * 0.62, -size * 0.78],
            [-size * 0.1, -size * 0.55],
            [-size * 0.1, 0],
            [-size * 0.62, -size * 0.2]
        ], "#28251f");
        polygon([
            [-size * 0.1, -size * 0.55],
            [size * 0.7, -size * 0.78],
            [size * 0.7, -size * 0.2],
            [-size * 0.1, 0]
        ], "#383229");
        ctx.restore();
    }
}

function drawHallway(time) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const horizon = height * 0.37;
    const lookingBack = keys.has("s") || keys.has("arrowdown");
    const jumpProgress = game.jumpTimer > 0 ? 1 - game.jumpTimer / 0.72 : 0;
    const jumpHeight = Math.sin(jumpProgress * Math.PI) * height * 0.055;
    const shift = game.cameraShift * width * 0.12;
    const flicker = Math.sin(time * 2.3) > 0.994 ? 0.15 : 1;
    const vanishingX = width * 0.5 + shift;
    const leftTop = width * 0.28 + shift * 0.3;
    const rightTop = width * 0.72 + shift * 0.3;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#090b0e";
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(0, -jumpHeight);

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
    if (lookingBack || game.mode === "lost") {
        drawFigure(width, horizon, danger, time);
    }

    if (!lookingBack && game.mode === "playing") {
        drawObstacles(width, horizon, vanishingX);
    }

    if (game.mode === "playing" && danger > 0.45) {
        const amount = (danger - 0.45) * 12;
        ctx.fillStyle = `rgba(115, 18, 12, ${amount * (0.25 + Math.sin(time * 9) * 0.08)})`;
        ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
    viewLabel.classList.toggle("visible", lookingBack && game.mode === "playing");
}

function updateHud() {
    const progress = Math.min(100, Math.floor(game.progress));
    const stamina = Math.max(0, Math.floor(game.stamina));
    progressBar.style.width = `${progress}%`;
    progressText.textContent = `${progress}%`;
    staminaBar.style.width = `${stamina}%`;
    staminaText.textContent = `${stamina}%`;
    warning.classList.toggle("visible", game.distance < 9 && game.mode === "playing");
    obstacleMessage.classList.toggle("visible", game.toastTimer > 0 && game.mode === "playing");
}

function finish(won) {
    game.mode = won ? "won" : "lost";
    document.body.classList.remove("playing");
    keys.clear();
    message.classList.remove("hidden");
    message.innerHTML = won
        ? '<p class="eyebrow">YOU MADE IT OUT</p><h1>THE DOOR</h1><p class="intro">You didn\'t stop running. For now, you\'re safe.</p><button id="start-button" type="button">PLAY AGAIN</button>'
        : '<p class="eyebrow">TOO LATE</p><h1>IT FOUND YOU</h1><p class="intro">Keep moving. Sprint when you need to make space.</p><button id="start-button" type="button">TRY AGAIN</button>';
    document.querySelector("#start-button").addEventListener("click", startGame);
}

function startGame() {
    game.mode = "playing";
    game.progress = 0;
    game.stamina = 100;
    game.distance = 18;
    game.time = 0;
    game.lastFrame = 0;
    game.cameraShift = 0;
    game.lane = 0;
    game.jumpTimer = 0;
    game.stumble = 0;
    game.toastTimer = 0;
    for (const obstacle of obstacles) {
        obstacle.cleared = false;
    }
    message.classList.add("hidden");
    document.body.classList.add("playing");
    keys.clear();
    updateHud();
}

function frame(timestamp) {
    const delta = game.lastFrame ? Math.min((timestamp - game.lastFrame) / 1000, 0.05) : 0;
    game.lastFrame = timestamp;
    game.time += delta;

    const running = keys.has("w") || keys.has("arrowup");
    const sprinting = running && keys.has("shift");
    const canSprint = sprinting && game.stamina > 0;
    game.cameraShift += (game.lane * 0.9 - game.cameraShift) * Math.min(delta * 6, 1);
    game.jumpTimer = Math.max(0, game.jumpTimer - delta);
    game.stumble = Math.max(0, game.stumble - delta);
    game.toastTimer = Math.max(0, game.toastTimer - delta);

    if (game.mode === "playing") {
        const previousProgress = game.progress;
        if (running) {
            const pace = game.stumble > 0 ? 0.28 : canSprint ? 1.75 : 1.05;
            game.progress += pace * delta;
            game.distance += game.stumble > 0 ? -0.12 * delta : (canSprint ? 0.46 : 0.24) * delta;
        } else {
            game.distance -= 0.62 * delta;
        }

        for (const obstacle of obstacles) {
            if (obstacle.cleared || game.progress < obstacle.progress) {
                continue;
            }

            obstacle.cleared = true;
            if (previousProgress < obstacle.progress && game.lane === obstacle.lane) {
                if (game.jumpTimer > 0) {
                    game.distance += 1.5;
                } else {
                    game.distance -= 4;
                    game.progress = Math.max(0, game.progress - 2);
                    game.stumble = 1;
                    game.toastTimer = 1.2;
                }
            }
        }

        if (canSprint) {
            game.stamina = Math.max(0, game.stamina - 27 * delta);
        } else {
            game.stamina = Math.min(100, game.stamina + 15 * delta);
        }

        updateHud();
        if (game.progress >= 100) {
            finish(true);
        } else if (game.distance <= 2) {
            finish(false);
        }
    }

    drawHallway(game.time);
    requestAnimationFrame(frame);
}

window.addEventListener("resize", resizeCanvas);
window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        event.preventDefault();
    }
    keys.add(key);
    if (!event.repeat && game.mode === "playing") {
        if (key === "a" || key === "arrowleft") {
            game.lane = Math.max(-1, game.lane - 1);
        } else if (key === "d" || key === "arrowright") {
            game.lane = Math.min(1, game.lane + 1);
        } else if (key === " " && game.jumpTimer === 0) {
            game.jumpTimer = 0.72;
        }
    }
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
document.addEventListener("visibilitychange", () => {
    if (document.hidden) keys.clear();
});
startButton.addEventListener("click", startGame);

resizeCanvas();
requestAnimationFrame(frame);
