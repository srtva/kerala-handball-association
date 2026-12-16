import * as T from "three";
const V = (...xyz) => new T.Vector3(...xyz);
const clamp = (t) => Math.max(0, Math.min(1, t));
const ease = (t, a, b) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};

const mat = (color, flatShading = false) =>
  new T.MeshPhongMaterial({
    color,
    flatShading,
    specular: 0x171f1b,
    shininess: 24,
  });
const bright = (color) => new T.MeshBasicMaterial({ color });

function add(parent, geo, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
const box = (p, m, a, b, c, ...pos) =>
  add(p, new T.BoxGeometry(a, b, c), m, ...pos);
function oval(p, m, x, y, z, w, h, d) {
  const o = add(p, new T.SphereGeometry(1, 14, 10), m, x, y, z);
  o.scale.set(w, h, d);
  return o;
}
function tex(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 3;
  return t;
}
function glow(color) {
  return tex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
function arena(s) {
  const floor = tex(1536, 2048, (c) => {
    c.fillStyle = "#0c5347";
    c.fillRect(0, 0, 1536, 2048);
    c.translate(768, 180);
    c.scale(68, 68);
    c.lineWidth = 0.055;
    c.strokeStyle = "#d7fbe7";
    function arc(r) {
      c.beginPath();
      c.moveTo(-1.5 - r, 0);
      c.arc(-1.5, 0, r, Math.PI, Math.PI / 2, true);
      c.lineTo(1.5, r);
      c.arc(1.5, 0, r, Math.PI / 2, 0, true);
      c.stroke();
    }
    c.fillStyle = "#083c34";
    arc(6);
    c.fill();
    c.setLineDash([0.3, 0.3]);
    arc(9);
    c.setLineDash([]);
    c.strokeRect(-10, 0, 20, 20);
    c.fillStyle = "#e3fcef";
    c.fillRect(-0.5, 7, 1, 0.05);
    c.fillRect(-0.08, 4, 0.16, 0.05);
    // Timber seams and soft pools under the stadium lights.
    for (let i = 0; i < 88; i++) {
      const x = -11 + i * 0.25;
      c.fillStyle = i % 3 ? "#00000009" : "#efffff07";
      c.fillRect(x, -2, 0.25, 24);
      c.fillStyle = "#0000001d";
      c.fillRect(x, -2, 0.009, 24);
      for (let y = -2 + (i % 4) * 0.77; y < 22; y += 3.2)
        c.fillRect(x, y, 0.25, 0.011);
    }
    for (const x of [-6, -2, 2, 6]) {
      const beam = c.createRadialGradient(x, 5, 0, x, 5, 4.8);
      beam.addColorStop(0, "#b8ffe528");
      beam.addColorStop(1, "#b8ffe500");
      c.fillStyle = beam;
      c.fillRect(x - 5, 0, 10, 10);
    }
    c.save();
    c.translate(0, 11.3);
    c.rotate(Math.PI);
    c.fillStyle = "#d4ffea33";
    c.font = "italic 1.1px Anton";
    c.textAlign = "center";
    c.fillText("KERALA", 0, 0);
    c.restore();
    for (let i = 0; i < 4500; i++) {
      c.fillStyle = "rgba(255,255,255,.035)";
      c.fillRect(Math.random() * 22 - 11, Math.random() * 22, 0.004, 0.28);
    }
  });
  const court = add(
    s,
    new T.PlaneGeometry(1536 / 68, 2048 / 68),
    new T.MeshPhongMaterial({ map: floor, shininess: 14, specular: 0x183f32 }),
    0,
    0,
    (1024 - 180) / 68,
  );
  court.rotation.x = -Math.PI / 2;
  const seating = tex(2048, 512, (c) => {
    c.fillStyle = "#021713";
    c.fillRect(0, 0, 2048, 512);
    for (let i = 0; i < 5200; i++) {
      const x = Math.random() * 2048,
        y = Math.random() * 512;
      c.fillStyle = ["#0b302b", "#255a50", "#162b2b", "#32514c", "#183739"][
        i % 5
      ];
      c.beginPath();
      c.arc(x, y, 3.2, 0, Math.PI * 2);
      c.fill();
      c.fillRect(x - 4, y + 3, 9, 6);
      if (i % 41 === 0) {
        c.fillStyle = "#bdffe1";
        c.fillRect(x, y, 2, 2);
      }
    }
    for (let y = 0; y < 512; y += 80) {
      c.fillStyle = "#0008";
      c.fillRect(0, y, 2048, 9);
    }
  });
  const stand = new T.MeshBasicMaterial({ map: seating, color: 0x455e58 });
  const glowLamp = new T.SpriteMaterial({
    map: glow("#b3fff2a0"),
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const boards = tex(2048, 96, (c) => {
    c.fillStyle = "#01150e";
    c.fillRect(0, 0, 2048, 96);
    c.fillStyle = "#73af87";
    c.textAlign = "center";
    c.font = "italic 37px Anton, sans-serif";
    for (let i = 0; i < 4; i++)
      c.fillText("KERALA   /   HANDBALL", 256 + i * 512, 68);
  });
  const lamps = tex(2048, 128, (c) => {
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 8; j++)
        for (let k = 0; k < 2; k++) {
          const x = 65 + i * 346 + j * 26,
            y = 48 + k * 30;
          c.fillStyle = "white";
          c.shadowBlur = 22;
          c.shadowColor = "#9dffda";
          c.fillRect(x, y, 20, 22);
        }
  });
  for (const [x, z, yaw] of [
    [0, -3.8, 0],
    [-11, 8, Math.PI / 2],
    [11, 8, -Math.PI / 2],
    [0, 20, Math.PI],
  ]) {
    const block = new T.Group();
    s.add(block);
    block.position.set(x, 0, z);
    block.rotation.y = yaw;
    const beam = bright(0x132e28);
    for (let i = -12; i <= 12; i += 3) {
      box(block, beam, 0.075, 3.4, 0.06, i, 5.1, 0.06);
      box(block, beam, 0.075, 0.09, 12, i, 7.2, 5.9);
    }
    for (const h of [4.9, 6.5, 7.18])
      box(block, beam, 24, 0.07, 0.12, 0, h, 0.07);

    add(block, new T.PlaneGeometry(24, 7), stand, 0, 3.5, 0);
    add(
      block,
      new T.PlaneGeometry(24, 0.9),
      new T.MeshBasicMaterial({ map: boards }),
      0,
      0.45,
      0.035,
    );
    box(block, bright(0x52af82), 24, 0.03, 0.03, 0, 0.94, 0.025);
    add(
      block,
      new T.PlaneGeometry(24, 1.7),
      new T.MeshBasicMaterial({ map: lamps, transparent: true, fog: false }),
      0,
      5.7,
      0.1,
    );
    for (let i = 0; i < 6; i++) {
      const lamp = new T.Sprite(glowLamp);
      lamp.position.set(-10.3 + i * 4.055, 5.7, 0.29);
      lamp.scale.set(5, 3, 1);
      block.add(lamp);
    }
    box(block, bright(0x1b7256), 24, 0.024, 0.05, 0, 3.95, 0.05);
  }
  const frame = mat(0xf7fff8),
    stripe = mat(0xec3527);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 10; i++)
      box(
        s,
        i % 2 ? stripe : frame,
        0.08,
        0.201,
        0.08,
        sign * 1.54,
        i * 0.2 + 0.1,
        0,
      );
    box(s, frame, 0.03, 2, 0.03, sign * 1.54, 1, -1.1);
  }
  for (let i = 0; i < 15; i++)
    box(
      s,
      i % 2 ? stripe : frame,
      3.16 / 15,
      0.08,
      0.08,
      -1.58 + ((i + 0.5) * 3.16) / 15,
      2.04,
      0,
    );
  const mesh = tex(64, 64, (c) => {
    c.strokeStyle = "#eefff6";
    c.lineWidth = 6;
    c.strokeRect(0, 0, 64, 64);
  });
  mesh.wrapS = mesh.wrapT = T.RepeatWrapping;
  mesh.repeat.set(34, 23);
  const netMat = new T.MeshBasicMaterial({
    map: mesh,
    transparent: true,
    side: T.DoubleSide,
    opacity: 0.7,
    depthWrite: false,
  });
  const net = add(s, new T.PlaneGeometry(3.08, 2, 34, 23), netMat, 0, 1, -1.1);
  const sideMat = netMat.clone();
  sideMat.map = mesh.clone();
  sideMat.map.repeat.set(12, 23);
  for (const d of [-1, 1])
    add(
      s,
      new T.PlaneGeometry(1.1, 2),
      sideMat,
      1.54 * d,
      1,
      -0.55,
    ).rotation.y = Math.PI / 2;
  const top = netMat.clone();
  top.map = mesh.clone();
  top.map.repeat.set(34, 12);
  add(s, new T.PlaneGeometry(3.08, 1.1), top, 0, 2, -0.55).rotation.x =
    Math.PI / 2;
  return net.geometry.attributes.position;
}
const shadowMat = new T.MeshBasicMaterial({
  map: glow("#000000fa"),
  transparent: true,
  depthWrite: false,
});
function shadow(s, size) {
  const sh = add(s, new T.PlaneGeometry(size, size * 0.63), shadowMat.clone());
  sh.rotation.x = -Math.PI / 2;
  return sh;
}
function athlete(s, number, keeper = false) {
  const player = new T.Group(),
    body = new T.Group();
  s.add(player);
  player.add(body);
  const shade = shadow(s, 1.7);
  const shirt = mat(keeper ? 0xf6a136 : 0x008858),
    shorts = mat(0x071c1b),
    skin = mat(0x95513b),
    hair = mat(0x130f10),
    white = mat(0xf7fff1),
    trim = mat(keeper ? 0x171d1e : 0xb9ff34);
  // Elliptical cross sections give shoulders, waist and jersey hem separate profiles.
  const vertices = [],
    indices = [];
  [
    [0, 0.182, 0.126],
    [0.12, 0.169, 0.122],
    [0.36, 0.218, 0.139],
    [0.49, 0.245, 0.125],
    [0.545, 0.17, 0.106],
    [0.56, 0.085, 0.084],
  ].forEach(([y, w, d], k) => {
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10;
      vertices.push(w * Math.cos(a), y, d * Math.sin(a));
      if (k) {
        const j = k * 20 + i,
          l = k * 20 + ((i + 1) % 20);
        indices.push(j - 20, j, l, l, l - 20, j - 20);
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const tint = [];
  for (let i = 0; i < vertices.length; i += 3) {
    const side =
      Math.abs(vertices[i]) > 0.158 && Math.abs(vertices[i + 2]) < 0.059;
    const k = side ? 0.37 : 1 - 0.13 * Math.cos((i * 2 * Math.PI) / 15);
    tint.push(k, k, k);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  const kit = shirt.clone();
  kit.vertexColors = true;
  add(body, geo, kit);
  oval(body, trim, 0, 0.023, 0, 0.182, 0.012, 0.127);

  oval(body, shorts, 0, -0.035, 0, 0.192, 0.115, 0.127);
  oval(body, trim, 0, 0.544, 0, 0.118, 0.024, 0.099);
  oval(body, skin, 0, 0.594, 0, 0.076, 0.098, 0.072);
  const head = new T.Group();
  body.add(head);
  head.position.y = 0.727;
  oval(head, skin, 0, 0, -0.016, 0.102, 0.14, 0.112);
  oval(head, hair, 0, 0.065, 0, 0.114, 0.099, 0.119);
  oval(head, hair, 0, 0.012, 0.065, 0.1, 0.093, 0.055);
  for (let j = 0; j < 24; j++) {
    const a = j * 2.39996,
      r = 0.092 * Math.sqrt(j / 24);
    oval(
      head,
      hair,
      r * Math.sin(a),
      0.155 - r * 0.6,
      (0.106 * Math.cos(a) * r) / 0.092,
      0.039,
      0.039 + 0.01 * Math.sin(j),
      0.043,
    );
  }
  oval(head, hair, 0, -0.094, -0.046, 0.085, 0.052, 0.075);
  oval(head, skin, 0, -0.018, -0.128, 0.017, 0.029, 0.018);
  for (const d of [-1, 1]) {
    oval(head, skin, d * 0.1, -0.012, 0, 0.017, 0.032, 0.019);
    oval(head, hair, d * 0.043, 0.012, -0.118, 0.024, 0.006, 0.006);
  }
  const print = tex(256, 384, (c) => {
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.font = "38px Anton, sans-serif";
    c.fillText(keeper ? "GK" : "KERALA", 128, 59);
    c.font = "235px Anton, sans-serif";
    c.fillText(number, 128, 314);
  });
  add(
    body,
    new T.PlaneGeometry(0.25, 0.35),
    new T.MeshBasicMaterial({ map: print, alphaTest: 0.35 }),
    0,
    0.34,
    0.143,
  );
  const legs = [],
    arms = [];
  for (const d of [-1, 1]) {
    const hip = new T.Group(),
      knee = new T.Group(),
      shoulder = new T.Group(),
      elbow = new T.Group(),
      grip = new T.Group();
    player.add(hip);
    hip.position.set(0.104 * d, -0.025, 0);
    hip.add(knee);
    knee.position.y = -0.414;
    body.add(shoulder);
    shoulder.position.set(0.221 * d, 0.446, 0);
    shoulder.add(elbow);
    elbow.position.y = -0.315;
    elbow.add(grip);
    grip.position.set(0, -0.42, 0);
    const cone = (parent, m, y, top, base, height) =>
      add(parent, new T.CylinderGeometry(top, base, height, 12), m, 0, y, 0);
    cone(hip, shorts, -0.109, 0.107, 0.105, 0.238);
    cone(hip, trim, -0.221, 0.108, 0.106, 0.022);
    cone(hip, skin, -0.308, 0.095, 0.067, 0.195);
    oval(knee, skin, 0, 0, 0, 0.068, 0.076, 0.074);
    cone(knee, skin, -0.112, 0.066, 0.055, 0.224);
    oval(knee, skin, 0, -0.115, 0.012, 0.069, 0.115, 0.069);
    cone(knee, white, -0.309, 0.06, 0.041, 0.23);
    cone(knee, shirt, -0.226, 0.061, 0.06, 0.02);
    oval(knee, white, 0, -0.443, -0.061, 0.061, 0.06, 0.144);
    oval(knee, trim, 0, -0.477, -0.064, 0.065, 0.03, 0.149);
    oval(shoulder, shirt, 0, 0, 0, 0.094, 0.097, 0.1);
    cone(shoulder, shirt, -0.075, 0.092, 0.079, 0.16);
    cone(shoulder, trim, -0.148, 0.081, 0.08, 0.019);
    cone(shoulder, skin, -0.236, 0.074, 0.05, 0.16);
    oval(elbow, skin, 0, 0, 0, 0.052, 0.056, 0.054);
    cone(elbow, skin, -0.136, 0.054, 0.032, 0.275);
    cone(elbow, white, -0.255, 0.038, 0.036, 0.047);
    oval(elbow, skin, 0, -0.318, 0, 0.047, 0.076, 0.031);
    for (let j = 0; j < 4; j++)
      oval(elbow, skin, (j - 1.5) * 0.02, -0.377, -0.01, 0.01, 0.039, 0.012);
    legs.push({ hip, knee });
    arms.push({ shoulder, elbow, grip });
  }
  return function pose(x, z, lift, yaw, lean, twist, limbs) {
    player.position.set(x, 0.93 + lift, z);
    player.rotation.y = yaw;
    body.rotation.set(lean, twist, 0);
    head.rotation.y = -twist * 0.56;
    shade.position.set(x, 0.009, z);
    shade.material.opacity = 1 - Math.max(0, lift) * 0.8;
    for (let i = 0; i < 2; i++) {
      const [a, b, c, d, e, f] = limbs[i],
        sign = i ? 1 : -1;
      legs[i].hip.rotation.set(a, 0, b * sign);
      legs[i].knee.rotation.x = -c;
      arms[i].shoulder.rotation.set(d, 0, e * sign);
      arms[i].elbow.rotation.x = f;
    }
    return arms[1].grip.getWorldPosition(V());
  };
}
function handball(scene) {
  const group = new T.Group();
  scene.add(group);
  const seam = mat(0x102b29);
  add(group, new T.SphereGeometry(0.094, 32, 22), seam);
  const ico = new T.IcosahedronGeometry(1, 0).attributes.position;
  const corners = new Map();
  const materials = [mat(0xf3ffe8), mat(0x006f43), mat(0xb1fa36)];
  const grain = tex(256, 256, (c) => {
    c.fillStyle = "#777";
    c.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4)
      for (let x = 0; x < 256; x += 4) {
        c.fillStyle = "#ddd";
        c.fillRect(x + (y % 8 ? 1 : 0), y, 2, 2);
      }
  });
  grain.colorSpace = T.NoColorSpace;
  for (const m of materials) {
    m.bumpMap = grain;
    m.bumpScale = 0.0018;
    m.shininess = 36;
    m.specular.setHex(0x404b42);
  }

  function face(points, m) {
    const center = points.reduce((v, p) => v.add(p), V()).normalize();
    const x = points[0].clone().projectOnPlane(center).normalize(),
      y = V().crossVectors(center, x);
    points.sort(
      (a, b) => Math.atan2(a.dot(y), a.dot(x)) - Math.atan2(b.dot(y), b.dot(x)),
    );
    const edge = points.map((p) =>
      p.clone().normalize().lerp(center, 0.045).multiplyScalar(0.098),
    );
    // Rounded leather panels with recessed seams.
    const positions = [],
      uv = [],
      idx = [];
    const n = 6;
    for (let k = 0; k < edge.length; k++) {
      const a = edge[k].clone().normalize(),
        b = edge[(k + 1) % edge.length].clone().normalize();
      let prev;
      for (let i = 0; i <= n; i++) {
        const row = positions.length / 3;
        for (let j = 0; j <= i; j++) {
          const q = center
            .clone()
            .multiplyScalar(1 - i / n)
            .addScaledVector(a, j / n)
            .addScaledVector(b, (i - j) / n)
            .normalize();
          uv.push(0.5 + 0.75 * q.dot(x), 0.5 + 0.75 * q.dot(y));
          positions.push(
            ...q.multiplyScalar(0.1 - 0.0024 * Math.pow(i / n, 9)).toArray(),
          );
          if (j < i) idx.push(prev + j, row + j + 1, row + j);
          if (j < i - 1) idx.push(prev + j, prev + j + 1, row + j + 1);
        }
        prev = row;
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    add(group, geo, m);
  }
  for (let i = 0; i < ico.count; i += 3) {
    const v = [0, 1, 2].map((j) => V().fromBufferAttribute(ico, i + j)),
      hex = [];
    for (let j = 0; j < 3; j++) {
      const p = v[j],
        key = p.toArray().join(",");
      if (!corners.has(key)) corners.set(key, new Map());
      for (const d of [1, 2]) {
        const b = v[(j + d) % 3],
          q = p.clone().lerp(b, 1 / 3);
        hex.push(q);
        corners.get(key).set(b.toArray().join(","), q);
      }
    }
    face(hex, materials[0]);
  }
  let i = 0;
  for (const c of corners.values())
    face([...c.values()], materials[++i % 3 ? 1 : 2]);
  return group;
}
export function createCourt(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.025, 60);
  scene.background = new T.Color(0x02140f);
  scene.fog = new T.FogExp2(0x01211a, 0.055);
  scene.add(new T.HemisphereLight(0xe3fff7, 0x65a487, 0.95));
  function light(color, intensity, x, y, z) {
    const l = new T.DirectionalLight(color, intensity);
    l.position.set(x, y, z);
    scene.add(l);
  }
  light(0xffefdb, 2.65, 6, 9, 5);
  light(0x97ffcc, 3.35, -4, 4, -6);
  const flecks = new T.BufferGeometry();
  const dust = [];
  for (let i = 0; i < 1000; i++)
    dust.push(
      Math.random() * 20 - 10,
      Math.random() * 6,
      Math.random() * 17 - 2,
    );
  flecks.setAttribute("position", new T.Float32BufferAttribute(dust, 3));
  const fleckField = new T.Points(
    flecks,
    new T.PointsMaterial({
      color: 0xd1ffe9,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      size: 0.014,
    }),
  );
  scene.add(fleckField);
  const net = arena(scene),
    passer = athlete(scene, "11"),
    shooter = athlete(scene, "7"),
    keeper = athlete(scene, "1", true);
  const ball = handball(scene),
    mark = shadow(scene, 0.52);
  const flair = new T.Sprite(
    new T.SpriteMaterial({
      map: glow("#deff73"),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(flair);
  const trace = new T.Line(
    new T.BufferGeometry().setFromPoints(Array.from({ length: 24 }, () => V())),
    new T.LineBasicMaterial({
      color: 0xc7ff61,
      transparent: true,
      opacity: 0.52,
    }),
  );
  scene.add(trace);
  function thrower(t) {
    const r = ease(t, 0.04, 0.158);
    return passer(
      -2.6,
      10.2 - 0.24 * r,
      0,
      -1.04,
      0.04 + r * 0.23,
      0.56 * (1 - r) - 0.28 * r,
      [
        [0.32, 0.19, 0.56, 1.32 - r, 0.52, 0.19],
        [0.12, 0.24, 0.48, -1.42 - 3.58 * r, 0.56 - 0.46 * r, -1.68 + 1.6 * r],
      ],
    );
  }
  function striker(t) {
    const receive = ease(t, 0.29, 0.36),
      wind = ease(t, 0.36, 0.49),
      release = ease(t, 0.49, 0.588),
      landing = ease(t, 0.59, 0.78);
    const jump = clamp((t - 0.425) / 0.32),
      air = 4 * jump * (1 - jump);
    const run = ease(t, 0.34, 0.74);
    return shooter(
      2.15 - 0.97 * run,
      8.45 - 2.95 * run,
      0.64 * air - 0.09 * Math.sin(wind * Math.PI),
      1.04 * (1 - wind) + 0.03,
      0.12 - 0.32 * wind + 0.56 * release - 0.24 * landing,
      0.08 + 0.49 * wind - 0.74 * release,
      [
        [
          0.42 + air * 0.93,
          0.26,
          0.72 + air * 0.41,
          1.37 + 0.37 * wind - 1.44 * release,
          0.17 + 0.65 * wind,
          0.17 + 0.43 * receive - 0.51 * wind,
        ],
        [
          0.17 - 0.64 * air,
          0.25,
          0.46 + 0.76 * air,
          1.42 + 0.32 * receive - 3.12 * wind - 3.69 * release,
          -0.2 + 0.98 * wind - 0.6 * release,
          0.04 - 0.48 * receive - 1.22 * wind + 1.56 * release,
        ],
      ],
    );
  }
  const from = thrower(0.14),
    caught = striker(0.34),
    shot = striker(0.56),
    post = V(1.403, 1.62, 0.034);
  const netPoint = V(0.87, 1.29, -1.09);
  function path(t) {
    if (t < 0.34) {
      const a = clamp((t - 0.14) / 0.2);
      return from
        .clone()
        .lerp(caught, a)
        .add(V(0, 1.12 * a * (1 - a), 0));
    }
    if (t < 0.81) {
      const a = clamp((t - 0.56) / 0.25);
      return shot
        .clone()
        .lerp(post, a)
        .add(V(0, 1.04 * a * (1 - a), 0));
    }
    if (t < 0.93) {
      const a = (t - 0.81) / 0.12;
      return post
        .clone()
        .lerp(netPoint, a)
        .add(V(0, 0.14 * a * (1 - a), 0));
    }
    const a = (t - 0.93) / 0.07;
    return netPoint
      .clone()
      .add(
        V(-0.21 * a, -0.68 * a * a, -0.23 * Math.sin(a * Math.PI) + 0.14 * a),
      );
  }
  let w = 0,
    h = 0;
  return function render(t) {
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      renderer.setPixelRatio(Math.min(1.65, devicePixelRatio, 1920 / w));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
    }
    const hand1 = thrower(t),
      hand2 = striker(t);
    const dive = ease(t, 0.605, 0.9);
    keeper(
      0.07 + dive * 0.56,
      0.63,
      0.17 * Math.sin(dive * Math.PI),
      Math.PI,
      -0.06,
      0,
      [
        [0.12, 0.36 + dive * 0.54, 0.27, 0.15, 2.07 + 0.35 * dive, 0.31],
        [0.1, 0.33 + 0.38 * dive, 0.22, 0.22, 2.12 - 0.82 * dive, 0.23],
      ],
    );
    const pos = t < 0.14 ? hand1 : t >= 0.34 && t < 0.56 ? hand2 : path(t);
    fleckField.position.y = t * 0.3;
    ball.position.copy(pos);
    ball.rotation.set(t * 29, t * 20, t * 11);
    mark.position.set(pos.x, 0.012, pos.z);
    mark.material.opacity = 0.46;
    const hit = Math.exp(-Math.abs(t - 0.81) * 105);
    flair.position.copy(post);
    flair.scale.setScalar(hit * 0.88);
    flair.material.opacity = hit * 0.83;
    trace.visible = (t > 0.14 && t < 0.34) || (t > 0.56 && t < 0.93);
    if (trace.visible) {
      const attr = trace.geometry.attributes.position;
      for (let i = 0; i < 24; i++) {
        const p = path(Math.max(t < 0.34 ? 0.14 : 0.56, t - i * 0.00115));
        attr.setXYZ(i, p.x, p.y, p.z);
      }
      attr.needsUpdate = true;
      trace.frustumCulled = false;
    }
    for (let i = 0; i < net.count; i++) {
      const d = Math.hypot(net.getX(i) - 0.87, net.getY(i) - 0.29);
      net.setZ(
        i,
        -0.38 *
          Math.exp(-3.6 * d * d) *
          Math.sin(Math.PI * clamp((t - 0.93) / 0.07)),
      );
    }
    net.needsUpdate = true;
    // Cut on the catch, then track the shot into a reverse angle beside the upright.
    const portrait = clamp((1.3 - camera.aspect) / 0.9);
    let eye, look, fov;
    if (t < 0.34) {
      const a = ease(t, 0.03, 0.34);
      const center = V(-2.33, 1.23, 9.93).lerp(V(2.03, 1.3, 8.25), a);
      eye = center
        .clone()
        .add(
          V(
            -1.5 + 2.1 * a,
            1.2 - 0.8 * a,
            3.25 + portrait * 1.6 + 1.45 * Math.sin(Math.PI * a),
          ),
        );
      look = center.clone().lerp(pos, 0.24);
      fov = 40 + portrait * 13;
    } else if (t < 0.59) {
      const a = (t - 0.34) / 0.25;
      look = V(2.06 - 0.83 * a, 1.14 + 0.62 * a, 8.2 - 1.94 * a);
      eye = look
        .clone()
        .add(V(3.62 - 2.12 * a, 0.24 - 0.88 * a, -0.47 + 3.92 * a));
      fov = 43 + portrait * 14;
    } else if (t < 0.755) {
      const a = (t - 0.59) / 0.165;
      eye = pos
        .clone()
        .add(V(0.45 - 0.22 * a, 0.19 + 0.14 * a, 1.23 - 0.35 * a));
      look = pos.clone().lerp(post, 0.21);
      fov = 53 + portrait * 16;
    } else {
      if (t < 0.866) {
        const a = ease(t, 0.755, 0.866);
        eye = V(0.56 + 0.32 * a, 1.38 + 0.38 * a, -0.62 - 0.23 * a);
        look = V(1.399, 1.63, 0.05).lerp(pos, 0.68);
        fov = 42 + portrait * 25 + hit * 3;
      } else {
        const a = ease(t, 0.866, 1);
        eye = V(1.29 - 0.39 * a, 1.68 - 1.23 * a, 0.37 + 0.06 * a);
        look = pos.clone().lerp(V(0.93, 1.27, -0.5), 0.25);
        fov = 54 + portrait * 16;
      }
    }
    camera.position.copy(eye);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.lookAt(look);
    camera.rotateZ(0.012 * hit);
    renderer.render(scene, camera);
  };
}
