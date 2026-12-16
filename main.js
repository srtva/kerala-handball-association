import "@fontsource/anton/latin-400.css";
import "@fontsource-variable/inter";
import "./style.css";
import { api, $, esc, date, eventTime, fileLink } from "./shared.js";
import { email, districts, teams } from "./association.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger);
if (
  import.meta.env.MODE !== "pages" &&
  location.pathname.startsWith("/admin")
) {
  document.body.className = "admin";
  $("main").innerHTML = "Opening workspace…";
  import("./admin.js").then((m) => m.start());
} else publicSite();

function publicSite() {
  import("./reel.js").then((m) => m.init());
  const toggle = $("#toggle");
  function menu(open) {
    toggle.setAttribute("aria-expanded", open);
    $("nav").classList.toggle("open", open);
  }
  toggle.onclick = () => menu(toggle.getAttribute("aria-expanded") !== "true");
  document.addEventListener("click", (e) => {
    if (!toggle.contains(e.target)) menu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("nav").classList.contains("open")) {
      menu(false);
      toggle.focus();
    }
  });
  const shots = [...document.querySelectorAll(".photos img")];
  let current = 0;
  function show(step) {
    current = (current + step + 3) % 3;
    shots.forEach((img, i) => img.classList.toggle("active", i === current));
    $(".index").textContent = "0" + (current + 1);
    $(".slides i").style.setProperty("--pos", current * 100 + "%");
  }
  $(".slides button").onclick = () => show(-1);
  $(".slides button:last-child").onclick = () => show(1);
  let start;
  $(".hero").addEventListener("touchstart", (e) => (start = e.touches[0]), {
    passive: true,
  });
  $(".hero").addEventListener("touchend", (e) => {
    const end = e.changedTouches[0],
      dx = start.clientX - end.clientX;
    if (
      Math.abs(dx) > 55 &&
      Math.abs(dx) > Math.abs(start.clientY - end.clientY)
    )
      show(Math.sign(dx));
  });
  $("#email").href = "mailto:" + email;
  $("#email").textContent = email;
  const district = $("#district");
  districts.forEach((d) => district.add(new Option(d)));
  district.onchange = () =>
    ($("#enquire").href =
      "mailto:" +
      email +
      "?subject=" +
      encodeURIComponent(district.value + " district handball enquiry") +
      "&body=" +
      encodeURIComponent(
        "Please share the handball organiser’s contact details for " +
          district.value +
          " and the next selection dates.",
      ));
  district.onchange();
  $(".teams").innerHTML = teams
    .map(
      ([name, info], i) =>
        `<button data-team="${i}"><img loading="lazy" src="${shots[i].src}" alt=""><span>${name} ↗</span></button>`,
    )
    .join("");
  const dialog = $("#detail");
  $(".close").onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  function open(kind, title, body, extra = "") {
    $(".content").innerHTML =
      `<div class="label">${esc(kind)}</div><h3 id="detailTitle">${esc(title)}</h3><p>${esc(body)}</p>${extra}`;
    dialog.showModal();
  }
  $(".teams").onclick = (e) => {
    const btn = e.target.closest("button");
    if (btn) {
      open(
        "State teams",
        ...teams[btn.dataset.team],
        '<a class="link" href="#districts">Choose your district ↗</a>',
      );
      $(".content a").onclick = () => dialog.close();
    }
  };
  let items = [],
    filter = "notices",
    last = "",
    limit = 6;
  const filters = {
    notices: "All updates",
    events: "Upcoming events",
    circulars: "Notices",
    documents: "Documents",
    press: "Press releases",
    past: "Past events",
  };
  function render() {
    $(".filters").innerHTML = Object.entries(filters)
      .map(
        ([key, name]) =>
          `<button data-filter="${key}" aria-pressed="${filter === key}">${name}</button>`,
      )
      .join("");
    const rows = items.filter(
      (p) =>
        ({
          notices: true,
          events: p.kind === "Event" && eventTime(p) >= Date.now(),
          past: p.kind === "Event" && eventTime(p) < Date.now(),
          circulars: p.kind === "Notice",
          documents: !!p.file,
          press: p.kind === "Press release",
        })[filter],
    );
    if (filter === "events" || filter === "past")
      rows.sort(
        (a, b) =>
          (filter === "events" ? 1 : -1) * (eventTime(a) - eventTime(b)),
      );
    $("#feed").innerHTML =
      rows
        .slice(0, limit)
        .map(
          (p) =>
            `<button class="entry" data-id="${p.id}"><small>${esc(p.kind)}</small><strong>${esc(p.title)}</strong><time>${p.event ? date(eventTime(p), true) : date(p.release)}</time><span>↗</span></button>`,
        )
        .join("") +
        (rows.length > limit
          ? '<button class="link more">Load more ↓</button>'
          : "") ||
      '<p class="empty">No ' +
        filters[filter].toLowerCase() +
        ' published yet. <a href="#contact">Contact the state office ↗</a></p>';
  }
  function tabs(key) {
    filter = key;
    limit = 6;
    render();
  }
  $(".filters").onclick = (e) => {
    if (e.target.dataset.filter) tabs(e.target.dataset.filter);
  };
  function route() {
    const key = location.hash.slice(1);
    if (Object.hasOwn(filters, key)) {
      tabs(key);
      $("#notices").scrollIntoView();
    }
  }
  document.querySelectorAll('a[href^="#"]').forEach((a) =>
    a.addEventListener("click", (e) => {
      const key = a.hash.slice(1);
      if (Object.hasOwn(filters, key)) {
        e.preventDefault();
        history.pushState(null, "", a.hash);
        route();
      }
    }),
  );
  window.addEventListener("hashchange", route);
  function detail(p) {
    if (p)
      open(
        p.kind + " · " + date(p.release),
        p.title,
        p.body,
        (p.event
          ? "<p><strong>" +
            date(eventTime(p), true) +
            "</strong><br>" +
            esc(p.venue) +
            "</p>"
          : "") + fileLink(p),
      );
  }
  $("#feed").onclick = (e) => {
    if (e.target.matches(".more")) {
      limit += 6;
      render();
      return;
    }
    detail(
      items.find(
        (p) => p.id === Number(e.target.closest(".entry")?.dataset.id),
      ),
    );
  };

  let rotating = 0;
  setInterval(() => {
    if (
      items.length < 2 ||
      document.hidden ||
      $("#headline").matches(":hover,:focus") ||
      matchMedia("(prefers-reduced-motion:reduce)").matches
    )
      return;
    rotating = (rotating + 1) % items.length;
    $("#headline").textContent = items[rotating].title;
    $("#headline").animate(
      [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 380 },
    );
  }, 8000);
  $("#headline").onclick = () =>
    items.length ? detail(items[rotating]) : $("#notices").scrollIntoView();
  async function load() {
    try {
      const data =
          import.meta.env.MODE === "pages"
            ? await fetch(import.meta.env.BASE_URL + "feed.json").then((r) => {
                if (!r.ok) throw Error("Feed unavailable");
                return r.json();
              })
            : await api("feed"),
        hash =
          JSON.stringify(data) +
          data.posts.filter((p) => p.event && eventTime(p) < Date.now()).length;
      if (last === hash) return;
      items = data.posts;
      rotating = 0;
      last = hash;
      $("#headline").textContent =
        items[0]?.title || "View the association noticeboard";
      $("#officers").innerHTML = data.committee
        .map(
          ([role, ...names]) =>
            `<div><small>${esc(role)}</small><strong>${names.map(esc).join("<br>")}</strong></div>`,
        )
        .join("");
      render();
      ScrollTrigger.refresh();
    } catch {
      if (!last) {
        $("#headline").textContent = "Updates unavailable";
        $("#feed").innerHTML =
          '<button class="link">Retry loading updates</button>';
        $("#feed button").onclick = load;
      }
    }
  }
  load();
  route();
  if (import.meta.env.MODE !== "pages")
    setInterval(() => {
      if (!document.hidden) load();
    }, 15000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) load();
  });
  gsap.matchMedia().add("(prefers-reduced-motion:no-preference)", () => {
    const dust = $(".dust");
    for (let i = 0; i < 42; i++) {
      const mote = document.createElement("i");
      mote.style.cssText =
        "left:" +
        Math.random() * 100 +
        "%;top:" +
        Math.random() * 100 +
        "%;animation-delay:-" +
        Math.random() * 12 +
        "s;animation-duration:" +
        (7 + Math.random() * 7) +
        "s";
      dust.append(mote);
    }
    gsap.fromTo(
      ".sceneImage",
      { clipPath: "inset(8% 7% 8% 7% round 12px)" },
      {
        clipPath: "inset(0% 0% 0% 0% round 0px)",
        ease: "none",
        scrollTrigger: {
          trigger: ".panorama",
          start: "top 94%",
          end: "center 55%",
          scrub: true,
        },
      },
    );
    gsap.fromTo(
      ".sceneImage img",
      { scale: 1.15, yPercent: -6 },
      {
        scale: 1.15,
        yPercent: 6,
        ease: "none",
        scrollTrigger: {
          trigger: ".panorama",
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      },
    );
    gsap.from(".photos", { scale: 1.055, duration: 2.1, ease: "power2.out" });
    gsap.from("h1 em", {
      yPercent: 110,
      duration: 0.83,
      ease: "power4.out",
      stagger: 0.09,
    });
    gsap.from(".heroText .label,.actions,.slides", {
      opacity: 0,
      y: 14,
      duration: 0.65,
      delay: 0.3,
      stagger: 0.1,
    });
    for (const el of document.querySelectorAll("h2,.teams button,#districts")) {
      gsap.from(el, {
        opacity: 0,
        y: 38,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 96%" },
      });
    }
    return () => dust.replaceChildren();
  });
}
