const imageInput = document.getElementById("imageInput");
const imageResults = document.getElementById("imageResults");
const hashInput = document.getElementById("hashInput");
const hashResults = document.getElementById("hashResults");
const fileA = document.getElementById("fileA");
const fileB = document.getElementById("fileB");
const compareButton = document.getElementById("compareButton");
const compareResults = document.getElementById("compareResults");

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
function showRows(container, rows) {
  container.innerHTML = rows.map(([label, value]) =>
    `<div class="result-row"><span>${escapeHTML(label)}</span><strong>${escapeHTML(String(value))}</strong></div>`
  ).join("");
  container.classList.remove("hidden");
}
function escapeHTML(value) {
  return value.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function fileType(file) {
  return file.type || (file.name.includes(".") ? file.name.split(".").pop().toUpperCase() + " (extension)" : "Unknown");
}
async function sha256(file) {
  if (!crypto.subtle) throw new Error("Secure browser context required. Open this page through HTTPS or localhost.");
  const data = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// Read a limited set of common EXIF fields from JPEG files. Other formats may not contain EXIF.
async function readJpegExif(file) {
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xFFD8) return [];
  const tags = [];
  let offset = 2;
  while (offset + 4 < view.byteLength) {
    if (view.getUint8(offset) !== 0xFF) break;
    const marker = view.getUint8(offset + 1);
    const length = view.getUint16(offset + 2);
    if (length < 2 || offset + 2 + length > view.byteLength) break;
    if (marker === 0xE1 && offset + 10 < view.byteLength &&
        view.getUint32(offset + 4) === 0x45786966) {
      const tiff = offset + 10;
      const endian = view.getUint16(tiff);
      const little = endian === 0x4949;
      if (!little && endian !== 0x4D4D) return [["EXIF", "Present, but byte order could not be read"]];
      const u16 = p => view.getUint16(p, little);
      const u32 = p => view.getUint32(p, little);
      if (u16(tiff + 2) !== 42) return [];
      const ifd = tiff + u32(tiff + 4);
      if (ifd + 2 > view.byteLength) return [];
      const count = Math.min(u16(ifd), 200);
      const names = {0x010F:"Camera make",0x0110:"Camera model",0x0132:"Date/time",0x0112:"Orientation",0x829A:"Exposure time",0x829D:"F-number",0x8827:"ISO",0x9003:"Date/time original",0x920A:"Focal length"};
      for (let i = 0; i < count; i++) {
        const entry = ifd + 2 + i * 12;
        if (entry + 12 > view.byteLength) break;
        const tag = u16(entry), type = u16(entry + 2), n = u32(entry + 4);
        if (!names[tag] || n > 200) continue;
        let value = "";
        if (type === 2) {
          const pos = n <= 4 ? entry + 8 : tiff + u32(entry + 8);
          if (pos >= 0 && pos + n <= view.byteLength) {
            value = new TextDecoder().decode(new Uint8Array(buffer, pos, n)).replace(/\0/g, "").trim();
          }
        } else if (type === 3 && n === 1) value = String(u16(entry + 8));
        else if (type === 4 && n === 1) value = String(u32(entry + 8));
        else if ((type === 5 || type === 10) && n === 1) {
          const pos = tiff + u32(entry + 8);
          if (pos + 8 <= view.byteLength) {
            const numerator = u32(pos), denominator = u32(pos + 4);
            value = denominator ? `${numerator}/${denominator}` : String(numerator);
          }
        }
        if (value) tags.push([names[tag], value]);
      }
      return tags;
    }
    offset += 2 + length;
  }
  return [];
}

imageInput.addEventListener("change", async () => {
  const file = imageInput.files[0];
  if (!file) return;
  const rows = [["File name", file.name], ["File size", formatBytes(file.size)], ["File type", fileType(file)], ["Last modified", new Date(file.lastModified).toLocaleString()]];
  try {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      rows.push(["Dimensions", `${img.naturalWidth} × ${img.naturalHeight} pixels`]);
      URL.revokeObjectURL(url);
      finishImage(rows, file);
    };
    img.onerror = () => { URL.revokeObjectURL(url); finishImage(rows, file); };
    img.src = url;
  } catch { finishImage(rows, file); }
});
async function finishImage(rows, file) {
  try {
    const exif = await readJpegExif(file);
    if (exif.length) rows.push(...exif);
    else rows.push(["EXIF metadata", "No supported EXIF fields found"]);
  } catch { rows.push(["EXIF metadata", "Could not read metadata"]); }
  showRows(imageResults, rows);
}

hashInput.addEventListener("change", async () => {
  const file = hashInput.files[0];
  if (!file) return;
  hashResults.classList.remove("hidden");
  hashResults.textContent = "Calculating SHA-256…";
  try {
    const digest = await sha256(file);
    hashResults.innerHTML = `<div class="result-row"><span>File</span><strong>${escapeHTML(file.name)}</strong></div><div class="result-row"><span>SHA-256</span></div><div class="hash-value">${digest}</div>`;
  } catch (error) { hashResults.textContent = error.message; }
});

function updateCompareButton() { compareButton.disabled = !(fileA.files[0] && fileB.files[0]); }
fileA.addEventListener("change", updateCompareButton);
fileB.addEventListener("change", updateCompareButton);
compareButton.addEventListener("click", async () => {
  const a = fileA.files[0], b = fileB.files[0];
  if (!a || !b) return;
  compareResults.classList.remove("hidden");
  compareResults.textContent = "Calculating both fingerprints…";
  try {
    const [ha, hb] = await Promise.all([sha256(a), sha256(b)]);
    const same = ha === hb;
    compareResults.innerHTML =
      `<div class="status ${same ? "good" : "warn"}">${same ? "✓ Identical content: hashes match" : "！Different content: hashes do not match"}</div>` +
      `<div class="result-row"><span>First file</span><strong>${escapeHTML(a.name)}</strong></div><div class="hash-value">${ha}</div>` +
      `<div class="result-row"><span>Second file</span><strong>${escapeHTML(b.name)}</strong></div><div class="hash-value">${hb}</div>`;
  } catch (error) { compareResults.textContent = error.message; }
});

// Drag-and-drop support for the image analyzer.
const drop = document.getElementById("imageDrop");
drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("dragover"); });
drop.addEventListener("dragleave", () => drop.classList.remove("dragover"));
drop.addEventListener("drop", e => {
  e.preventDefault(); drop.classList.remove("dragover");
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith("image/")) {
    const transfer = new DataTransfer(); transfer.items.add(file); imageInput.files = transfer.files;
    imageInput.dispatchEvent(new Event("change"));
  }
});
