// Panel, pointer and keyboard interaction, sharing and saving.

import { CFG, rad, clamp } from "./geometry.js";
import { SPECIES, SPECIES_BY_ID, drawThumbnail } from "./flowers.js";
import { PRESETS, WRAPS, RIBBONS, MAIN_COUNT, FILLER_COUNT } from "./app.js";

const $ = (id) => document.getElementById(id);

function fromPreset(index) {
  const p = PRESETS[index];
  return { main: p.main(MAIN_COUNT), filler: p.filler(FILLER_COUNT), wrap: p.wrap, ribbon: p.ribbon };
}

const validCode = (c) =>
  Array.isArray(c) && SPECIES_BY_ID.has(c[0]) && Number.isInteger(c[1]) && c[1] >= 0 && c[1] < SPECIES_BY_ID.get(c[0]).colors.length;

// The whole bouquet lives in the URL hash so that it can be shared as a link.
function loadState() {
  const state = { ...fromPreset(0), butterflies: 1, petals: true, closeups: false, bloom: 1, message: "" };
  try {
    const saved = JSON.parse(decodeURIComponent(location.hash.slice(1)));
    const list = (v, n) => Array.isArray(v) && v.length === n && v.every(validCode);
    const index = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
    if (list(saved.m, MAIN_COUNT)) state.main = saved.m;
    if (list(saved.f, FILLER_COUNT)) state.filler = saved.f;
    if (index(saved.w, WRAPS.length)) state.wrap = saved.w;
    if (index(saved.r, RIBBONS.length)) state.ribbon = saved.r;
    if (index(saved.b, 4)) state.butterflies = saved.b;
    if (typeof saved.t === "string") state.message = saved.t.slice(0, 120);
  } catch {
    // no shared bouquet in the address
  }
  return state;
}

export function setupUI(FlowerScene) {
  const state = loadState();
  const canvas = $("stage");
  let scene;
  try {
    scene = new FlowerScene(canvas, state);
  } catch (error) {
    console.error(error);
    $("toast").textContent = "This page needs WebGL2. Please try an up-to-date browser with hardware acceleration on.";
    $("toast").classList.add("show");
    return;
  }
  const brush = { species: "lily", color: 0, target: "main" };

  let toastTimer;
  const toast = (text) => {
    $("toast").textContent = text;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2200);
  };

  const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const setButton = (id, name, label) => {
    $(id).innerHTML = `${icon(name)}<span>${label}</span>`;
  };

  const button = (parent, label, onClick, className = "") => {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = label;
    el.className = className;
    el.addEventListener("click", onClick);
    parent.append(el);
    return el;
  };

  // --- Panel ---
  const cards = SPECIES.map((species) => {
    const card = button($("gallery"), "", () => choose(species.id, 0), "card");
    const art = document.createElement("canvas");
    art.width = art.height = 112;
    const label = document.createElement("span");
    label.textContent = species.name;
    card.append(art, label);
    card.title = `${species.name}: ${species.meaning}`;
    drawThumbnail(art, species, 0);
    return { card, art, species };
  });

  function choose(speciesId, color) {
    brush.species = speciesId;
    brush.color = color;
    const species = SPECIES_BY_ID.get(speciesId);
    for (const c of cards) {
      const on = c.species.id === speciesId;
      c.card.setAttribute("aria-pressed", on);
      drawThumbnail(c.art, c.species, on ? color : 0);
    }
    $("brush-name").textContent = `${species.colors[color].name} ${species.name.toLowerCase()}`;
    $("brush-meaning").textContent = species.meaning;
    $("colors").replaceChildren();
    species.colors.forEach((col, i) => {
      const sw = button($("colors"), "", () => choose(speciesId, i), "swatch");
      sw.style.background = `linear-gradient(135deg, rgb(${col.tip}), rgb(${col.body}) 55%, rgb(${col.base}))`;
      sw.title = col.name;
      sw.setAttribute("aria-label", col.name);
      sw.setAttribute("aria-pressed", i === color);
    });
  }

  function save() {
    const data = { m: state.main, f: state.filler, w: state.wrap, r: state.ribbon, b: state.butterflies, t: state.message };
    history.replaceState(null, "", `#${encodeURIComponent(JSON.stringify(data))}`);
  }

  function setSlot(slot) {
    const code = [brush.species, brush.color];
    if (slot < MAIN_COUNT) state.main[slot] = code;
    else state.filler[slot - MAIN_COUNT] = code;
    scene.buildSlot(slot, true);
    save();
  }

  function fill(target) {
    const code = () => [brush.species, brush.color];
    if (target !== "filler") state.main = state.main.map(code);
    if (target !== "main") state.filler = state.filler.map(code);
    scene.buildFlowers(true);
    save();
  }

  button($("apply"), "Big blooms", () => fill("main"));
  button($("apply"), "Small blooms", () => fill("filler"));
  button($("apply"), "Everything", () => fill("all"));

  const refreshChips = () => {
    [...$("wraps").children].forEach((el, i) => el.setAttribute("aria-pressed", i === state.wrap));
    [...$("ribbons").children].forEach((el, i) => el.setAttribute("aria-pressed", i === state.ribbon));
    [...$("flies").children].forEach((el, i) => el.setAttribute("aria-pressed", i === state.butterflies));
  };

  const applyBouquet = (next) => {
    Object.assign(state, next);
    scene.buildWrapping();
    scene.buildFlowers();
    scene.replay();
    refreshChips();
    save();
    sync();
  };

  PRESETS.forEach((preset, i) => button($("presets"), preset.name, () => applyBouquet(fromPreset(i))));
  const surprise = button($("presets"), "", () => {
    const rand = (n) => Math.floor(Math.random() * n);
    const code = () => {
      const s = SPECIES[rand(SPECIES.length)];
      return [s.id, rand(s.colors.length)];
    };
    const mains = [code(), code(), code()];
    const small = [code(), code(), code(), code()];
    applyBouquet({
      main: state.main.map((_, i) => mains[i % mains.length]),
      filler: state.filler.map((_, i) => small[i % small.length]),
      wrap: rand(WRAPS.length),
      ribbon: rand(RIBBONS.length),
    });
  }, "accent");
  surprise.innerHTML = `${icon("dice")}<span>Surprise me</span>`;

  const swatches = (parent, list, key) => {
    list.forEach((item, i) => {
      const sw = button(parent, "", () => {
        state[key] = i;
        scene.buildWrapping();
        refreshChips();
        save();
      }, "swatch");
      sw.style.background = `linear-gradient(135deg, rgb(${item.light}), rgb(${item.dark}))`;
      sw.title = item.name;
      sw.setAttribute("aria-label", item.name);
    });
  };
  swatches($("wraps"), WRAPS, "wrap");
  swatches($("ribbons"), RIBBONS, "ribbon");

  for (let n = 0; n < 4; n++) {
    button($("flies"), String(n), () => {
      state.butterflies = n;
      refreshChips();
      save();
    });
  }

  const showMessage = () => {
    $("note").textContent = state.message;
    $("note").hidden = !state.message.trim();
  };
  $("message").value = state.message;
  $("message").addEventListener("input", (e) => {
    state.message = e.target.value;
    showMessage();
    save();
  });

  $("bloom").addEventListener("input", (e) => (state.bloom = Number(e.target.value) / 100));
  $("petals").addEventListener("change", (e) => (state.petals = e.target.checked));
  $("closeups").addEventListener("change", (e) => (state.closeups = e.target.checked));

  $("btn-link").addEventListener("click", async () => {
    save();
    try {
      await navigator.clipboard.writeText(location.href);
      toast("Link copied. Anyone who opens it sees your bouquet.");
    } catch {
      toast("Copy the address bar to share your bouquet.");
    }
  });

  $("btn-save").addEventListener("click", () => {
    const out = document.createElement("canvas");
    out.width = canvas.width;
    out.height = canvas.height;
    const g = out.getContext("2d");
    const back = g.createRadialGradient(out.width / 2, out.height * 0.45, 0, out.width / 2, out.height * 0.45, out.width * 0.7);
    back.addColorStop(0, "#241a26");
    back.addColorStop(1, "#08070a");
    g.fillStyle = back;
    g.fillRect(0, 0, out.width, out.height);
    scene.renderFrame(0);
    g.drawImage(canvas, 0, 0);
    g.drawImage(scene.fx, 0, 0);
    if (state.message.trim()) {
      const px = Math.round(out.width / Math.max(40, state.message.length * 0.7));
      g.font = `italic ${clamp(px, 14, 48)}px Georgia, serif`;
      g.textAlign = "center";
      g.fillStyle = "#fff3e6";
      g.fillText(state.message, scene.cx * (canvas.width / scene.viewW), out.height * 0.07, out.width * 0.9);
    }
    const link = document.createElement("a");
    link.download = "bouquet.png";
    link.href = out.toDataURL("image/png");
    link.click();
  });

  // --- Playback controls ---
  const sync = () => {
    setButton("btn-toggle", scene.paused ? "play" : "pause", scene.paused ? "Play" : "Pause");
    setButton("btn-cam", "spin", scene.autoCamera ? "Spin: on" : "Spin: off");
    $("btn-cam").setAttribute("aria-pressed", scene.autoCamera);
  };
  const toggle = () => {
    scene.paused = !scene.paused;
    sync();
  };
  const replay = () => {
    scene.replay();
    sync();
  };
  const autoCam = () => {
    scene.autoCamera = !scene.autoCamera;
    if (scene.autoCamera) scene.yawOffset = scene.userYaw - scene.spinYaw; // resume without a jump
    sync();
  };
  const fullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };
  $("btn-toggle").addEventListener("click", toggle);
  $("btn-replay").addEventListener("click", replay);
  $("btn-cam").addEventListener("click", autoCam);
  $("btn-full").addEventListener("click", fullscreen);

  // iPhones have no page fullscreen, so do not offer a button that does nothing.
  $("btn-full").hidden = !document.documentElement.requestFullscreen;

  // --- Panel open / close ---
  const layout = () => {
    const open = !document.body.classList.contains("panel-closed");
    const narrow = window.innerWidth <= 720;
    scene.insetRight = open && !narrow ? $("panel").offsetWidth : 0;
    scene.insetBottom = narrow ? (open ? $("panel").offsetHeight : 0) + document.querySelector(".controls").offsetHeight + 16 : 0;
    scene.layout();
    setButton("btn-panel", open ? "close" : "studio", open ? "Close" : "Studio");
    $("btn-panel").setAttribute("aria-expanded", open);
  };
  $("btn-panel").addEventListener("click", () => {
    document.body.classList.toggle("panel-closed");
    layout();
  });

  // --- Pointer: drag to orbit, pinch to zoom, tap to plant ---
  const pointers = new Map();
  let travelled = 0;
  let pinch = 0;

  const zoomBy = (factor) => {
    scene.userZoom = clamp(scene.userZoom * factor, 0.65, 3.2);
    sync();
  };

  const hover = (e) => {
    const slot = scene.pick(e.clientX, e.clientY);
    scene.hover = slot;
    canvas.style.cursor = slot >= 0 ? "pointer" : "grab";
    const tip = $("tip");
    tip.hidden = slot < 0;
    if (slot >= 0) {
      const { species, color } = scene.slots[slot];
      tip.textContent = `${species.colors[color].name} ${species.name.toLowerCase()} · ${e.pointerType === "mouse" ? "click" : "tap"} to replace`;
      tip.style.left = `${e.clientX}px`;
      tip.style.top = `${e.clientY}px`;
    }
  };
  const unhover = () => {
    scene.hover = -1;
    $("tip").hidden = true;
  };

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 1) travelled = 0;
    else travelled = 99;
    pinch = 0;
  });

  canvas.addEventListener("pointermove", (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) {
      if (e.pointerType === "mouse") hover(e);
      return;
    }
    const dx = e.clientX - last[0];
    const dy = e.clientY - last[1];
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    travelled += Math.abs(dx) + Math.abs(dy);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoomBy(gap / pinch);
      pinch = gap;
    } else if (travelled > 6) {
      unhover();
      scene.yawOffset += dx * 0.007;
      scene.userYaw += dx * 0.007;
      scene.userTilt = clamp(scene.userTilt + dy * 0.006, rad(-20), rad(75));
      sync();
    }
  });

  canvas.addEventListener("pointerup", (e) => {
    if (!pointers.delete(e.pointerId) || travelled > 6) return;
    const slot = scene.pick(e.clientX, e.clientY);
    if (slot >= 0) setSlot(slot);
    scene.burst(e.clientX, e.clientY, slot);
  });
  canvas.addEventListener("pointercancel", (e) => pointers.delete(e.pointerId));
  canvas.addEventListener("pointerleave", unhover);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.0012));
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, button")) return;
    const key = e.key.toLowerCase();
    if (key === " ") {
      e.preventDefault();
      toggle();
    } else if (key === "r") replay();
    else if (key === "c") autoCam();
    else if (key === "f") fullscreen();
  });

  window.addEventListener("resize", () => {
    scene.resize();
    layout();
  });

  choose(brush.species, brush.color);
  refreshChips();
  showMessage();
  layout();
  sync();

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    state.petals = false;
    $("petals").checked = false;
  }

  let lastTime = performance.now();
  function tick(now) {
    const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.1);
    lastTime = now;
    if (!scene.paused) scene.seconds += dt;
    scene.clock += dt;
    scene.renderFrame(dt);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  window.__bouquet = scene;
}
