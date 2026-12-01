// Pure-JS Zero-Dependency ZIP Archive Builder (STORE method 0 — ideal for JPG/MP4/PNG/WebP)
// Zero-copy Blob assembly: keeps each file chunk separate until Blob creation to minimize peak memory.

(function (globalScope) {
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    CRC_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function toDosDateTime(date = new Date()) {
    const year = Math.max(1980, date.getFullYear());
    const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
    return { dosDate, dosTime };
  }

  class ZipBuilder {
    constructor() {
      this.parts = [];
      this.centralRecords = [];
      this.offset = 0;
      this.usedNames = new Set();
      this.encoder = new TextEncoder();
      this.fileCount = 0;
    }

    _uniqueName(rawPath) {
      let clean = String(rawPath || "file.bin")
        .replace(/\\/g, "/")
        .replace(/^\/+/, "")
        .replace(/\/+/g, "/");
      if (!this.usedNames.has(clean)) {
        this.usedNames.add(clean);
        return clean;
      }
      const dot = clean.lastIndexOf(".");
      const slash = clean.lastIndexOf("/");
      const hasExt = dot > slash;
      const base = hasExt ? clean.slice(0, dot) : clean;
      const ext = hasExt ? clean.slice(dot) : "";
      let n = 2;
      while (this.usedNames.has(`${base}_${n}${ext}`)) n++;
      const unique = `${base}_${n}${ext}`;
      this.usedNames.add(unique);
      return unique;
    }

    addFile(pathInZip, dataUint8, modDate = new Date()) {
      const data = dataUint8 instanceof Uint8Array ? dataUint8 : new Uint8Array(dataUint8);
      const nameStr = this._uniqueName(pathInZip);
      const nameBytes = this.encoder.encode(nameStr);
      const crc = crc32(data);
      const size = data.byteLength;
      const { dosDate, dosTime } = toDosDateTime(modDate);

      // Local File Header (30 bytes + filename)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true); // signature
      lv.setUint16(4, 20, true); // version needed (2.0)
      lv.setUint16(6, 0x0800, true); // general purpose bit flag (UTF-8)
      lv.setUint16(8, 0, true); // compression method: 0 (STORE)
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true); // compressed size
      lv.setUint32(22, size, true); // uncompressed size
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true); // extra field length
      localHeader.set(nameBytes, 30);

      // Central Directory File Header (46 bytes + filename)
      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true); // signature
      cv.setUint16(4, 20, true); // version made by
      cv.setUint16(6, 20, true); // version needed
      cv.setUint16(8, 0x0800, true); // UTF-8 flag
      cv.setUint16(10, 0, true); // method: STORE
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true); // extra len
      cv.setUint16(32, 0, true); // comment len
      cv.setUint16(34, 0, true); // disk number start
      cv.setUint16(36, 0, true); // internal attrs
      cv.setUint32(38, 0, true); // external attrs
      cv.setUint32(42, this.offset, true); // relative offset of local header
      centralHeader.set(nameBytes, 46);

      this.parts.push(localHeader, data);
      this.centralRecords.push(centralHeader);
      this.offset += localHeader.byteLength + size;
      this.fileCount++;
    }

    buildParts() {
      let centralSize = 0;
      for (const rec of this.centralRecords) centralSize += rec.byteLength;

      // End of Central Directory Record (22 bytes)
      const eocd = new Uint8Array(22);
      const ev = new DataView(eocd.buffer);
      ev.setUint32(0, 0x06054b50, true); // EOCD signature
      ev.setUint16(4, 0, true); // disk number
      ev.setUint16(6, 0, true); // disk with central dir
      ev.setUint16(8, this.fileCount, true); // entries on this disk
      ev.setUint16(10, this.fileCount, true); // total entries
      ev.setUint32(12, centralSize, true); // size of central dir
      ev.setUint32(16, this.offset, true); // offset of start of central dir
      ev.setUint16(20, 0, true); // comment length

      return [...this.parts, ...this.centralRecords, eocd];
    }

    toBlob() {
      return new Blob(this.buildParts(), { type: "application/zip" });
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { ZipBuilder, crc32 };
  } else {
    globalScope.ZipBuilder = ZipBuilder;
  }
})(typeof self !== "undefined" ? self : globalThis);
