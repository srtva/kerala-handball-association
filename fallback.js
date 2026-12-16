// The same court rendered ahead of time for devices with no hardware WebGL.
// Keep only the current section of the play and its neighbours decoded.
export async function replay(canvas) {
  const ctx = canvas.getContext("2d");
  let size = "",
    requested = 0,
    painted = -1;
  const groups = new Map();
  function load(index) {
    const group = Math.floor(index / 12);
    if (!groups.has(group)) {
      const pending = fetch(
        import.meta.env.BASE_URL + "replay/" + size + "-" + group + ".bin",
      ).then(async (response) => {
        if (!response.ok) throw Error("Replay segment unavailable");
        const data = await response.arrayBuffer(),
          view = new DataView(data),
          frames = [];
        for (let offset = 0; offset < data.byteLength;) {
          const length = view.getUint32(offset + 4, true) + 8;
          const blob = new Blob([data.slice(offset, offset + length)], {
            type: "image/webp",
          });
          frames.push(createImageBitmap(blob));
          offset += length;
        }
        return Promise.all(frames);
      });
      groups.set(group, pending);
    }
    return groups.get(group);
  }
  async function render(t) {
    const next = canvas.clientWidth < canvas.clientHeight ? "tall" : "wide";
    if (next !== size) {
      groups.clear();
      size = next;
      painted = -1;
    }
    requested = Math.round(t * 180);
    if (requested === painted) return;
    const frame = requested,
      orientation = size;
    const images = await load(frame);
    if (
      size !== orientation ||
      Math.floor(requested / 12) !== Math.floor(frame / 12)
    )
      return;
    const img = images[requested % 12];
    if (canvas.width !== img.width) {
      canvas.width = img.width;
      canvas.height = img.height;
    }
    ctx.drawImage(img, 0, 0);
    painted = requested;
    const current = Math.floor(requested / 12);
    for (const key of groups.keys())
      if (Math.abs(key - current) > 1) groups.delete(key);
    if (current < 15)
      load((current + 1) * 12).catch(() => groups.delete(current + 1));
  }
  await render(0);
  return render;
}
export function hardwareAvailable() {
  const probe = document.createElement("canvas");
  const context = probe.getContext("webgl2");
  if (!context) return false;
  const extension = context.getExtension("WEBGL_debug_renderer_info");
  const device = extension
    ? context.getParameter(extension.UNMASKED_RENDERER_WEBGL)
    : "";
  context.getExtension("WEBGL_lose_context")?.loseContext();
  return !/swiftshader|llvmpipe|software rasterizer/i.test(device);
}
