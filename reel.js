import { $ } from "./shared.js";
import { hardwareAvailable, replay } from "./fallback.js";
export function init() {
  const reel = $(".reel"),
    film = $(".cinema"),
    hero = $(".hero"),
    play = $(".play"),
    resume = $(".resume");
  const seek = $(".playhead");
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  let frame,
    playing = false,
    autoStart,
    progress = 0,
    queued = false,
    last = -1;
  const span = () => reel.offsetHeight - $(".sticky").offsetHeight;
  const offset = () => Math.max(0, $(".sticky").offsetHeight - innerHeight);
  const chapters = [
    "The pass",
    "The catch",
    "Jump shot",
    "Off the post",
    "Goal",
  ];
  function paint() {
    queued = false;
    const range = span();
    if (!range || !frame) return;
    progress = Math.max(0, Math.min(1, (scrollY - offset()) / range));
    if (progress === last) return;
    last = progress;
    const blend = Math.min(1, progress / 0.078);
    film.style.opacity = blend;
    hero.style.transform = "scale(" + (1 + blend * 0.09) + ")";
    film.inert = blend < 0.55;
    hero.inert = !film.inert;
    if (blend === 0) return;
    const raw = Math.min(1, Math.max(0, (progress - 0.055) / 0.915));
    // Ease into the upright for a short contact beat in either scroll direction.
    const t =
      raw > 0.75 && raw < 0.87
        ? 0.81 + (raw - 0.81) * (0.24 + 0.76 * ((raw - 0.81) / 0.06) ** 2)
        : raw;
    frame(t);
    const chapter =
      t < 0.31 ? 0 : t < 0.46 ? 1 : t < 0.805 ? 2 : t < 0.93 ? 3 : 4;
    $(".filmBottom small").textContent = "0" + (chapter + 1) + " / 05";
    $(".filmBottom strong").textContent = chapters[chapter];
    seek.value = Math.round(raw * 1000);
    seek.style.setProperty("--played", raw * 100 + "%");
    seek.setAttribute(
      "aria-valuetext",
      chapters[chapter] + " · " + Math.round(raw * 100) + "%",
    );
    resume.textContent = playing
      ? "Pause"
      : progress > 0.97
        ? "Replay"
        : "Play";
  }
  function update() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(paint);
    }
  }
  function stop() {
    playing = false;
    resume.textContent = progress > 0.97 ? "Replay" : "Play";
  }
  function tick(now) {
    if (!playing) return;
    const t = Math.min(1, (now - autoStart) / 11500);
    window.scrollTo({ top: offset() + span() * t, behavior: "instant" });
    paint();
    if (t < 1) requestAnimationFrame(tick);
    else stop();
  }
  function start() {
    if (playing) {
      stop();
      return;
    }
    reel.classList.add("opted");
    playing = true;
    autoStart = performance.now() - (progress > 0.97 ? 0 : progress * 11500);
    resume.textContent = "Pause";
    requestAnimationFrame(tick);
  }
  resume.onclick = start;
  seek.oninput = () => {
    stop();
    const position = 0.055 + (0.915 * seek.valueAsNumber) / 1000;
    window.scrollTo({ top: offset() + span() * position, behavior: "instant" });
    paint();
  };
  for (const event of ["wheel", "touchstart", "keydown", "pointerdown"])
    window.addEventListener(
      event,
      (e) => {
        if (playing && !e.target.closest?.(".resume") && e.key !== "Tab")
          stop();
      },
      { passive: true },
    );
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", () => {
    last = -1;
    update();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  let loading;
  async function load() {
    if (frame) return;
    try {
      loading ??= hardwareAvailable()
        ? import("./court.js").then((m) => m.createCourt($("canvas")))
        : replay($("canvas"));
      frame = await loading;
      reel.classList.add("ready");
      update();
    } catch (err) {
      console.warn("3D unavailable", err);
      reel.classList.remove("ready");
      $(".scrollCue").hidden = true;
      play.textContent = "Explore Association ↓";
      play.onclick = () => $("#association").scrollIntoView();
    }
  }
  play.onclick = async () => {
    play.disabled = true;
    await load();
    play.disabled = false;
    if (frame) start();
    else $("#association").scrollIntoView();
  };
  if (!reduced.matches) {
    reel.classList.add("ready");
    load();
  }
  reduced.addEventListener("change", () => {
    stop();
    reel.classList.remove("opted");
    if (reduced.matches) {
      film.inert = true;
      hero.inert = false;
      film.style.opacity = 0;
      hero.style.transform = "";
      last = -1;
      progress = 0;
    } else load().then(update);
  });
}
