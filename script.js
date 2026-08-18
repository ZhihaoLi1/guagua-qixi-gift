const panels = [...document.querySelectorAll(".prize")];
const progressText = document.querySelector("#progressText");
const progressCount = document.querySelector("#progressCount");
const progressBar = document.querySelector("#progressBar");
const resetButton = document.querySelector("#resetTicket");
const winner = document.querySelector("#winner");
const confettiCanvas = document.querySelector("#confetti");

const prizeCatalog = [
  {
    id: "poop",
    number: "壹",
    level: "呱趣奖",
    title: "拉屎不报券",
    description: "拉屎后忘记在拉屎群发送 💩 报备时，凭此券可免除一次 500 元罚款。使用后罚款当场清零，不得追罚、不得翻旧账。",
    terms: ["免罚 500 元", "限用一次"],
  },
  {
    id: "queen",
    number: "贰",
    level: "呱呱女王奖",
    title: "下次见面当女王大人券",
    description: "下次见面期间，呱呱志豪什么都听女王大人的，不忤逆女王大人，并负责给女王大人捏脚。女王大人说了算。",
    terms: ["言听计从", "不许忤逆", "附赠捏脚"],
  },
  {
    id: "gold",
    number: "叁",
    level: "至尊金呱奖",
    title: "金镯子兑换券",
    description: "凭券兑换一只由呱呱艺凡亲自挑选的金镯子。款式、圈口和见面日期，由女王大人最终决定。这份七夕承诺不打折。",
    terms: ["有效期：兑到为止", "真金白银", "艺凡专属"],
  },
];

const revealed = new Set();
const assignedPrizes = new Map();
const scratchState = new WeakMap();
let nextPrizeIndex = 0;
let audioContext;

function createPrizeContent(prize) {
  const fragment = document.createDocumentFragment();
  const level = document.createElement("p");
  const title = document.createElement("h2");
  const description = document.createElement("p");
  const terms = document.createElement("div");

  level.className = "prize__level";
  level.textContent = prize.level;
  title.textContent = prize.title;
  description.textContent = prize.description;
  terms.className = "prize__terms";

  prize.terms.forEach((term) => {
    const item = document.createElement("span");
    item.textContent = term;
    terms.append(item);
  });

  fragment.append(level, title, description, terms);
  return fragment;
}

function assignNextPrize(panel) {
  if (assignedPrizes.has(panel)) return assignedPrizes.get(panel);

  const prize = prizeCatalog[nextPrizeIndex];
  if (!prize) return null;

  nextPrizeIndex += 1;
  assignedPrizes.set(panel, prize);
  panel.dataset.prize = prize.id;
  panel.classList.add(`prize--${prize.id}`);
  panel.querySelector(".prize__number").textContent = prize.number;
  panel.querySelector(".prize__content").replaceChildren(createPrizeContent(prize));
  panel.querySelector(".scratch-surface").setAttribute(
    "aria-label",
    `刮开${prize.level}，按回车键可揭晓`,
  );
  return prize;
}

function resetPrizePanel(panel) {
  panel.classList.remove("is-revealed", "prize--poop", "prize--queen", "prize--gold");
  delete panel.dataset.prize;
  panel.querySelector(".prize__number").textContent = "✦";

  const waiting = document.createElement("p");
  waiting.className = "prize__waiting";
  waiting.textContent = "七夕心意签";
  panel.querySelector(".prize__content").replaceChildren(waiting);

  const canvas = panel.querySelector(".scratch-surface");
  canvas.removeAttribute("aria-disabled");
  canvas.setAttribute("aria-label", "刮开一张七夕心意签，按回车键可揭晓");
  sizeScratchCanvas(canvas);
}

function sizeScratchCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(rect.width * ratio));
  canvas.height = Math.max(1, Math.round(rect.height * ratio));

  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  paintScratchLayer(context, rect.width, rect.height);

  scratchState.set(canvas, {
    context,
    drawing: false,
    lastPoint: null,
    checks: 0,
  });
}

function paintScratchLayer(context, width, height) {
  context.globalCompositeOperation = "source-over";
  context.clearRect(0, 0, width, height);

  const coating = context.createLinearGradient(0, 0, width, height);
  coating.addColorStop(0, "#ddd7cc");
  coating.addColorStop(0.34, "#aaa19c");
  coating.addColorStop(0.58, "#eee5d2");
  coating.addColorStop(1, "#a39a96");
  context.fillStyle = coating;
  context.fillRect(0, 0, width, height);

  context.save();
  context.globalAlpha = 0.2;
  context.fillStyle = "#ffffff";
  for (let y = 9; y < height; y += 15) {
    for (let x = 9; x < width; x += 15) {
      context.beginPath();
      context.arc(x + ((y / 15) % 2) * 5, y, 1.15, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.restore();

  context.strokeStyle = "rgba(48, 40, 41, 0.48)";
  context.lineWidth = 1;
  context.setLineDash([4, 5]);
  context.strokeRect(9, 9, Math.max(0, width - 18), Math.max(0, height - 18));
  context.setLineDash([]);

  context.fillStyle = "#7b2029";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "800 11px 'PingFang SC', sans-serif";
  context.fillText("七 夕 心 意 签", width / 2, height / 2 - 21);
  context.fillStyle = "#282522";
  context.font = "800 17px 'PingFang SC', sans-serif";
  context.fillText("刮 开 有 喜", width / 2, height / 2 + 4);
  context.font = "700 9px 'Courier New', monospace";
  context.fillText("MAGPIE BRIDGE · 100% WIN", width / 2, height / 2 + 28);
}

function pointFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function scratchLine(canvas, from, to) {
  const state = scratchState.get(canvas);
  if (!state) return;

  const { context } = state;
  context.save();
  context.globalCompositeOperation = "destination-out";
  context.lineWidth = 34;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(to.x, to.y);
  context.stroke();
  context.restore();
}

function scratchedRatio(canvas) {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  let transparent = 0;
  let sampled = 0;

  for (let index = 3; index < pixels.length; index += 4 * 24) {
    sampled += 1;
    if (pixels[index] < 40) transparent += 1;
  }

  return sampled ? transparent / sampled : 0;
}

function bindScratchPanel(panel) {
  const canvas = panel.querySelector(".scratch-surface");
  sizeScratchCanvas(canvas);

  canvas.addEventListener("pointerdown", (event) => {
    if (revealed.has(panel)) return;
    assignNextPrize(panel);
    const state = scratchState.get(canvas);
    state.drawing = true;
    state.lastPoint = pointFromEvent(canvas, event);
    canvas.setPointerCapture(event.pointerId);
    scratchLine(canvas, state.lastPoint, state.lastPoint);
  });

  canvas.addEventListener("pointermove", (event) => {
    const state = scratchState.get(canvas);
    if (!state?.drawing || revealed.has(panel)) return;
    const nextPoint = pointFromEvent(canvas, event);
    scratchLine(canvas, state.lastPoint, nextPoint);
    state.lastPoint = nextPoint;
    state.checks += 1;

    if (state.checks % 8 === 0 && scratchedRatio(canvas) >= 0.42) {
      revealPanel(panel);
    }
  });

  const finishStroke = () => {
    const state = scratchState.get(canvas);
    if (!state) return;
    state.drawing = false;
    state.lastPoint = null;
    if (!revealed.has(panel) && scratchedRatio(canvas) >= 0.42) revealPanel(panel);
  };

  canvas.addEventListener("pointerup", finishStroke);
  canvas.addEventListener("pointercancel", finishStroke);
  canvas.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      assignNextPrize(panel);
      revealPanel(panel);
    }
  });
}

function revealPanel(panel, withSound = true) {
  if (revealed.has(panel)) return;
  assignNextPrize(panel);
  revealed.add(panel);
  panel.classList.add("is-revealed");
  panel.querySelector(".scratch-surface").setAttribute("aria-disabled", "true");
  if (withSound) playRevealTone(revealed.size);
  updateProgress();
}

function updateProgress() {
  const count = revealed.size;
  progressCount.textContent = `${count} / ${panels.length}`;
  progressBar.style.width = `${(count / panels.length) * 100}%`;

  const statusMessages = [
    "鹊桥心意，等待艺凡开启",
    "第一份心意：呱趣奖已签收",
    "第二份心意：女王大人请收好",
    "鹊桥圆满：至尊金呱奖已送达",
  ];
  progressText.textContent = statusMessages[count];

  if (count === panels.length) {
    winner.hidden = false;
    launchConfetti();
  }
}

function playRevealTone(step) {
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = [523.25, 659.25, 783.99][Math.min(step - 1, 2)];
    gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, audioContext.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.34);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.36);
  } catch {
    // The ticket remains fully usable when audio playback is unavailable.
  }
}

function launchConfetti() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  confettiCanvas.width = width * ratio;
  confettiCanvas.height = height * ratio;
  const context = confettiCanvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);

  const colors = ["#7b2029", "#b9975b", "#1b1a19", "#faf7ef", "#d6cfc4"];
  const pieces = Array.from({ length: 110 }, (_, index) => ({
    x: width * (0.2 + Math.random() * 0.6),
    y: height * 0.32,
    vx: (Math.random() - 0.5) * 9,
    vy: -4 - Math.random() * 9,
    gravity: 0.16 + Math.random() * 0.1,
    rotation: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.26,
    size: 5 + Math.random() * 7,
    color: colors[index % colors.length],
  }));

  const startedAt = performance.now();
  function frame(now) {
    context.clearRect(0, 0, width, height);
    for (const piece of pieces) {
      piece.vy += piece.gravity;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.rotation += piece.spin;
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.rotation);
      context.fillStyle = piece.color;
      context.fillRect(-piece.size / 2, -piece.size / 3, piece.size, piece.size * 0.66);
      context.restore();
    }
    if (now - startedAt < 3600) requestAnimationFrame(frame);
    else context.clearRect(0, 0, width, height);
  }
  requestAnimationFrame(frame);
}

resetButton.addEventListener("click", () => {
  revealed.clear();
  assignedPrizes.clear();
  nextPrizeIndex = 0;
  winner.hidden = true;
  panels.forEach(resetPrizePanel);
  updateProgress();
});

panels.forEach(bindScratchPanel);
updateProgress();

let resizeTimer;
window.addEventListener("resize", () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    panels.forEach((panel) => {
      if (!revealed.has(panel)) sizeScratchCanvas(panel.querySelector(".scratch-surface"));
    });
  }, 160);
});
