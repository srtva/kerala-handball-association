import "./workspace.css";
import { api, $, esc, date, local, fileLink, eventTime } from "./shared.js";
const main = $("main");
const credentials = `<label>Username<input name="name" autocomplete="username" required minlength="3" maxlength="80"></label><label>Password<input type="password" name="password" minlength="12" maxlength="200" required placeholder="At least 12 characters"></label>`;
function submit(form, action) {
  form.onsubmit = async (e) => {
    e.preventDefault();
    const button = e.submitter;
    button.disabled = true;
    const output = form.querySelector("output");
    output.textContent = "Saving…";
    try {
      await action(new FormData(form));
      output.textContent = "Saved";
    } catch (error) {
      output.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}
export async function start() {
  document.title = "Committee workspace · KHA";
  $(".signin").outerHTML = '<a class="link" href="/">View site ↗</a>';
  try {
    const { setup, user } = await api("session");
    if (!user) {
      document.body.classList.add("signedOut");
      main.innerHTML = `<form class="login"><div class="label">Committee workspace</div><h3>${setup ? "Create administrator" : "Sign in"}</h3>${setup ? '<label>One-time setup code<input required type="password" name="code" autocomplete="off"></label><small>Use the private setup code supplied by the server owner.</small>' : ""}${credentials}<button class="btn">${setup ? "Create account" : "Sign in"} →</button><output role="status"></output></form>`;
      const pwd = $(".login [name=password]");
      pwd.autocomplete = setup ? "new-password" : "current-password";
      pwd.placeholder = setup
        ? "At least 12 characters"
        : "Enter your password";
      pwd.parentElement.className = "secret";
      pwd.insertAdjacentHTML(
        "afterend",
        '<button class="reveal" type="button">Show</button>',
      );
      $(".reveal").onclick = (e) => {
        pwd.type = pwd.type === "password" ? "text" : "password";
        e.currentTarget.textContent = pwd.type === "password" ? "Show" : "Hide";
      };
      submit($("form"), async (data) => {
        await api("login", "POST", Object.fromEntries(data));
        location.reload();
      });
      return;
    }
    await dashboard(user);
  } catch (err) {
    main.textContent = err.message;
  }
}
async function dashboard(user) {
  main.innerHTML = `<aside class="rail"><div class="profile"><b>${esc(user.name.slice(0, 1).toUpperCase())}</b><div>${esc(user.name)}<small>${user.admin ? "Administrator" : "Editor"}</small></div></div>
 <a href="#publications">Publications</a><a href="#preferences">Workspace settings</a><button class="logout">Sign out</button></aside>
 <div class="desk"><div id="publications" class="label">Committee workspace</div>
 <div class="bar"><h2>Publications</h2><button class="btn new">+ New entry</button></div>
 <div class="tools"><input id="search" type="search" aria-label="Search publications" placeholder="Search titles, content or files"><select id="typeFilter" aria-label="Category"><option value="">All categories</option><option>Event</option><option>Notice</option><option>Document</option><option>Press release</option></select></div>
 <div class="statuses"></div><div class="list"></div>
 <div id="preferences" class="label">Workspace settings</div><div class="settings"></div>
 <details><summary>Change password</summary><form id="password"><label>Current password<input type="password" name="current" autocomplete="current-password" required></label><label>New password<input type="password" name="password" minlength="12" maxlength="200" autocomplete="new-password" required></label><button class="btn">Change password</button><output></output></form></details></div>`;
  $(".logout").onclick = async () => {
    await api("logout", "POST");
    location.reload();
  };
  submit($("#password"), async (d) => {
    await api("password", "POST", Object.fromEntries(d));
    $("#password").reset();
  });
  $(".new").onclick = () => editor({});
  await refresh();
  if (user.admin) {
    const { committee } = await api("feed");
    $(".settings").innerHTML =
      `<details><summary>Committee directory</summary><form id="directory"><label>One role per line. Separate the role and member names with a vertical bar.<textarea name="people" rows="9" required>${esc(committee.map((r) => r.join(" | ")).join("\n"))}</textarea></label><button class="btn">Publish directory</button><output></output></form></details>
 <details><summary>Editor access</summary><div id="accounts"></div><form id="invite"><p>Editors can publish, change and delete entries. Directory and account settings are restricted to the administrator.</p>${credentials}<button class="btn">Add editor</button><output></output></form></details>`;
    submit($("#directory"), async (d) =>
      api("committee", "PUT", {
        committee: d
          .get("people")
          .trim()
          .split("\n")
          .filter((s) => s.trim())
          .map((s) => s.split("|").map((v) => v.trim())),
      }),
    );
    const users = async () => {
      $("#accounts").innerHTML = (await api("users"))
        .map(
          (u) =>
            `<div class="bar">${esc(u.name)}<button class="link" data-id="${u.id}">Revoke access</button></div>`,
        )
        .join("");
    };
    await users();
    $("#accounts").onclick = async (e) => {
      if (
        e.target.dataset.id &&
        confirm("Revoke this editor’s access and close their sessions?")
      ) {
        await api("users/" + e.target.dataset.id, "DELETE");
        await users();
      }
    };
    submit($("#invite"), async (d) => {
      await api("users", "POST", Object.fromEntries(d));
      $("#invite").reset();
      await users();
    });
  }
}
let selection = "All";
function status(p) {
  return !p.release
    ? "Draft"
    : p.release > Date.now()
      ? "Scheduled"
      : "Published";
}
async function refresh() {
  const entries = await api("posts");
  const search = $("#search"),
    category = $("#typeFilter");
  function display() {
    const q = search.value.trim().toLowerCase();
    const matches = entries.filter(
      (p) =>
        (!category.value || p.kind === category.value) &&
        [p.title, p.body, p.file, p.venue].join(" ").toLowerCase().includes(q),
    );
    const rows = matches.filter(
      (p) => selection === "All" || selection === status(p),
    );
    $(".statuses").innerHTML = ["All", "Published", "Scheduled", "Draft"]
      .map(
        (key) =>
          `<button data-status="${key}" aria-pressed="${selection === key}">${key} <b>${key === "All" ? matches.length : matches.filter((p) => status(p) === key).length}</b></button>`,
      )
      .join("");
    $(".list").innerHTML =
      rows
        .map(
          (p, i) =>
            `<button class="entry" data-index="${i}"><strong><small>${esc(p.kind)}${p.file ? " · Attachment" : ""}</small>${esc(p.title)}<small>By ${esc(p.author)}${p.event ? " · " + date(eventTime(p), true) : ""}</small></strong><time><b class="${status(p)}">${status(p)}</b>${p.release ? date(p.release, true) : ""}</time><span>Edit ↗</span></button>`,
        )
        .join("") || '<p class="empty">No entries in this view.</p>';
    $(".list").onclick = (e) => {
      const btn = e.target.closest("[data-index]");
      if (btn) editor(rows[btn.dataset.index]);
    };
  }
  search.oninput = category.onchange = display;
  $(".statuses").onclick = (e) => {
    const button = e.target.closest("button");
    if (button) {
      selection = button.dataset.status;
      display();
      $(".statuses [aria-pressed=true]").focus({ preventScroll: true });
    }
  };
  display();
}
function editor(p) {
  const dialog = $("#detail");
  $(".content").innerHTML =
    `<form id="edit"><h3 id="detailTitle">${p.id ? "Edit" : "New"} entry</h3>
 <label>Category<select name="kind">${["Notice", "Event", "Document", "Press release"].map((k) => `<option ${k === p.kind ? "selected" : ""}>${k}</option>`).join("")}</select></label>
 <label>Title<input name="title" required maxlength="150" value="${esc(p.title)}"></label>
 <div id="eventFields"><label>Event start · IST<input type="datetime-local" name="event" value="${esc(p.event)}"></label><label>Venue<input name="venue" maxlength="180" value="${esc(p.venue)}"></label></div>
 <label>Description<textarea name="body" maxlength="12000" rows="5">${esc(p.body)}</textarea></label>
 ${p.file ? fileLink(p) + '<label class="remove"><input type="checkbox" name="remove"> Remove current attachment</label>' : ""}
 <label>${p.file ? "Replace" : "Add"} attachment<input type="file" name="attachment" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx,.pptx"></label><small>PDF, Word, Excel, PowerPoint, JPEG or PNG · 12 MB maximum</small>
 <label>Publication<select name="status"><option value="draft">Save as draft</option><option value="publish">${p.release && p.release <= Date.now() ? "Keep published" : "Publish now"}</option><option value="schedule">Schedule release</option></select></label>
 <label id="schedule">Publish at · IST<input type="datetime-local" name="when" value="${p.release ? local(p.release) : ""}"></label>
 <div class="bar"><button class="btn">Save entry</button>${p.id ? '<button class="link delete" type="button">Delete entry</button>' : ""}</div><output role="status"></output></form>`;
  const form = $("#edit"),
    fields = form.elements;
  fields.status.value = p.release
    ? p.release > Date.now()
      ? "schedule"
      : "publish"
    : "draft";
  function update() {
    $("#eventFields").hidden = fields.kind.value !== "Event";
    fields.event.required = !$("#eventFields").hidden;
    $("#schedule").hidden = fields.status.value !== "schedule";
    fields.when.required = !$("#schedule").hidden;
  }
  fields.kind.onchange = fields.status.onchange = update;
  update();
  let dirty = false;
  form.oninput = () => {
    dirty = true;
  };
  const discard = () => !dirty || confirm("Discard unsaved changes?");
  dialog.oncancel = (e) => {
    if (!discard()) e.preventDefault();
  };
  $(".close").onclick = () => {
    if (discard()) dialog.close();
  };
  if (p.id)
    $(".delete").onclick = async () => {
      if (confirm("Delete this entry and its attachment permanently?")) {
        try {
          await api("posts/" + p.id + "/" + p.version, "DELETE");
          dialog.close();
          await refresh();
        } catch (err) {
          $("#edit output").textContent = err.message;
        }
      }
    };
  submit(form, async (d) => {
    if (p.id) {
      d.set("id", p.id);
      d.set("version", p.version);
    }
    const scheduled = Date.parse(d.get("when") + "+05:30");
    if (d.get("status") === "schedule" && !(scheduled > Date.now()))
      throw Error("Choose a future release time.");
    d.set(
      "release",
      d.get("status") === "draft"
        ? ""
        : d.get("status") === "schedule"
          ? scheduled
          : p.release && p.release < Date.now()
            ? p.release
            : Date.now(),
    );
    await api("posts", "POST", d);
    selection = "All";
    $("#search").value = "";
    $("#typeFilter").value = "";
    await refresh();
    dialog.close();
  });
  dialog.showModal();
  dialog.scrollTop = 0;
}
