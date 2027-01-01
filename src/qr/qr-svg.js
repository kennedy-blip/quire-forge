// Deterministic QR encoder. Byte mode, level L, versions 1..6, output as an
// inline SVG string. The SVG contains a white background and a single path of
// black module rectangles; nothing time-based, no external references.

const SIZES = { 1: 21, 2: 25, 3: 29, 4: 33, 5: 37, 6: 41 };
const DATA_CAPACITY = { 1: 17, 2: 32, 3: 53, 4: 78, 5: 106, 6: 134 };
const ECC_BIN = {
  1: [7, 1, 19, 0, 0],
  2: [10, 1, 34, 0, 0],
  3: [15, 1, 55, 0, 0],
  4: [20, 1, 80, 0, 0],
  5: [26, 1, 108, 0, 0],
  6: [18, 2, 68, 0, 0]
};
const ALIGNMENT = {
  1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34]
};
const VERSION_PATTERN = null; // not used for versions 1..6
const DATA_BITS_PER_VERSION = { 1: 152, 2: 272, 3: 440, 4: 640, 5: 864, 6: 1088 };

// Generator polynomials indexed by ECC codeword count (level L, versions 1..6).
const GENERATORS = {
  7: [87, 229, 146, 149, 238, 102, 21],
  10: [251, 67, 46, 61, 118, 70, 64, 94, 32, 45],
  15: [8, 183, 61, 91, 202, 37, 51, 58, 58, 237, 140, 124, 5, 99, 105],
  18: [215, 234, 158, 94, 184, 97, 118, 170, 79, 187, 152, 148, 252, 179, 5, 98, 96, 153],
  20: [17, 60, 79, 50, 61, 163, 26, 187, 202, 180, 221, 225, 83, 239, 156, 164, 212, 212, 188, 190],
  26: [173, 125, 158, 2, 103, 182, 118, 17, 145, 201, 111, 28, 165, 53, 161, 21, 245, 142, 13, 102, 48, 227, 153, 145, 218, 70]
};

const GALOIS_LOG = [
  1,
  2,
  4,
  8,
  16,
  32,
  64,
  128,
  29,
  58,
  116,
  232,
  205,
  135,
  19,
  38,
  76,
  152,
  45,
  90,
  180,
  117,
  234,
  201,
  143,
  3,
  6,
  12,
  24,
  48,
  96,
  192,
  157,
  39,
  78,
  156,
  37,
  74,
  148,
  53,
  106,
  212,
  181,
  119,
  238,
  193,
  159,
  35,
  70,
  140,
  5,
  10,
  20,
  40,
  80,
  160,
  93,
  186,
  105,
  210,
  185,
  111,
  222,
  161,
  95,
  190,
  97,
  194,
  153,
  47,
  94,
  188,
  101,
  202,
  137,
  15,
  30,
  60,
  120,
  240,
  253,
  231,
  211,
  187,
  107,
  214,
  177,
  127,
  254,
  225,
  223,
  163,
  91,
  182,
  113,
  226,
  217,
  175,
  67,
  134,
  17,
  34,
  68,
  136,
  13,
  26,
  52,
  104,
  208,
  189,
  103,
  206,
  129,
  31,
  62,
  124,
  248,
  237,
  199,
  147,
  59,
  118,
  236,
  197,
  151,
  51,
  102,
  204,
  133,
  23,
  46,
  92,
  184,
  109,
  218,
  169,
  79,
  158,
  33,
  66,
  132,
  21,
  42,
  84,
  168,
  77,
  154,
  41,
  82,
  164,
  85,
  170,
  73,
  146,
  57,
  114,
  228,
  213,
  183,
  115,
  230,
  209,
  191,
  99,
  198,
  145,
  63,
  126,
  252,
  229,
  215,
  179,
  123,
  246,
  241,
  255,
  227,
  219,
  171,
  75,
  150,
  49,
  98,
  196,
  149,
  55,
  110,
  220,
  165,
  87,
  174,
  65,
  130,
  25,
  50,
  100,
  200,
  141,
  7,
  14,
  28,
  56,
  112,
  224,
  221,
  167,
  83,
  166,
  81,
  162,
  89,
  178,
  121,
  242,
  249,
  239,
  195,
  155,
  43,
  86,
  172,
  69,
  138,
  9,
  18,
  36,
  72,
  144,
  61,
  122,
  244,
  245,
  247,
  243,
  251,
  235,
  203,
  139,
  11,
  22,
  44,
  88,
  176,
  125,
  250,
  233,
  207,
  131,
  27,
  54,
  108,
  216,
  173,
  71,
  142,
  1
];

const GALOIS_ANTLOG = [
  null, 0, 1, 25, 2, 50, 26, 198, 3, 223, 51, 238, 27, 104, 199, 75, 4, 100,
  224, 14, 52, 141, 239, 129, 28, 193, 105, 248, 200, 8, 76, 113, 5, 138,
  101, 47, 225, 36, 15, 33, 53, 147, 142, 218, 240, 18, 130, 69, 29, 181,
  194, 125, 106, 39, 249, 185, 201, 154, 9, 120, 77, 228, 114, 166, 6, 191,
  139, 98, 102, 221, 48, 253, 226, 152, 37, 179, 16, 145, 34, 136, 54, 208,
  148, 206, 143, 150, 219, 189, 241, 210, 19, 92, 131, 56, 70, 64, 30, 66,
  182, 163, 195, 72, 126, 110, 107, 58, 40, 84, 250, 133, 186, 61, 202, 94,
  155, 159, 10, 21, 121, 43, 78, 212, 229, 172, 115, 243, 167, 87, 7, 112,
  192, 247, 140, 128, 99, 13, 103, 74, 222, 237, 49, 197, 254, 24, 227, 165,
  153, 119, 38, 184, 180, 124, 17, 68, 146, 217, 35, 32, 137, 46, 55, 63,
  209, 91, 149, 188, 207, 205, 144, 135, 151, 178, 220, 252, 190, 97, 242,
  86, 211, 171, 20, 42, 93, 158, 132, 60, 57, 83, 71, 109, 65, 162, 31, 45,
  67, 216, 183, 123, 164, 118, 196, 23, 73, 236, 127, 12, 111, 246, 108,
  161, 59, 82, 41, 157, 85, 170, 251, 96, 134, 177, 187, 204, 62, 90, 203,
  89, 95, 176, 156, 169, 160, 81, 11, 245, 22, 235, 122, 117, 44, 215, 79,
  174, 213, 233, 230, 231, 173, 232, 116, 214, 244, 234, 168, 80, 88, 175
];

const TYPE_BITS = {
  0: '111011111000100', 1: '111001011110011', 2: '111110110101010', 3: '111100010011101',
  4: '110011000101111', 5: '110001100011000', 6: '110110001000001', 7: '110100101110110'
};

const MASK_PATTERNS = [
  (r, c) => (r + c) % 2 === 0,
  (r, c) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) === 0,
  (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
];

function binaryString(value, length) {
  return value.toString(2).padStart(length, '0');
}

function chooseVersion(dataLength) {
  for (let v = 1; v <= 6; v += 1) {
    if (DATA_CAPACITY[v] >= dataLength) return v;
  }
  throw new Error('QR_TOO_LARGE');
}

function dataBits(payload, version) {
  const bytes = Array.from(new TextEncoder().encode(payload));
  const maxVersion = 9;
  const modeLength = 4;
  const lengthBits = version <= 9 ? 8 : 16;
  const capacity = DATA_BITS_PER_VERSION[version];
  let bitstring = '0100' + binaryString(bytes.length, lengthBits);
  for (const b of bytes) bitstring += binaryString(b, 8);
  if (bitstring.length > capacity) throw new Error('QR_TOO_LARGE');
  // terminator
  const rem = capacity - bitstring.length;
  if (rem >= 4) bitstring += '0000';
  else bitstring += '0'.repeat(Math.max(0, rem));
  // delimit to byte boundary
  while (bitstring.length % 8 !== 0) bitstring += '0';
  // pad with 0xEC, 0x11 alternating
  const totalBits = DATA_BITS_PER_VERSION[version];
  let padByteIndex = 0;
  while (bitstring.length < totalBits) {
    const val = padByteIndex % 2 === 0 ? 0xec : 0x11;
    bitstring += binaryString(val, 8);
    padByteIndex += 1;
  }
  return bitstring;
}

function makeErrorBlock(block, blockNumber, version) {
  const info = ECC_BIN[version];
  const errorBlockSize = info[0];
  let codeWordsPerBlock;
  if (blockNumber < info[1]) codeWordsPerBlock = info[2];
  else codeWordsPerBlock = info[4];
  const mpCo = block.slice();
  for (let i = 0; i < errorBlockSize; i += 1) mpCo.push(0);
  const generator = GENERATORS[errorBlockSize];
  const genResult = new Array(generator.length).fill(0);
  for (let i = 0; i < codeWordsPerBlock; i += 1) {
    const coefficient = mpCo.shift();
    if (coefficient === 0) continue;
    const alphaExp = GALOIS_ANTLOG[coefficient];
    for (let n = 0; n < generator.length; n += 1) {
      let v = alphaExp + generator[n];
      if (v > 255) v = v % 255;
      v = GALOIS_LOG[v];
      genResult[n] = v;
      mpCo[n] = genResult[n] ^ mpCo[n];
    }
  }
  while (mpCo.length < codeWordsPerBlock) mpCo.push(0);
  return mpCo;
}

function buildCodewordStream(version, bitstring) {
  const info = ECC_BIN[version];
  const dataBlockSizes = Array(info[1]).fill(info[2]);
  if (info[3] !== 0) {
    for (let i = 0; i < info[3]; i += 1) dataBlockSizes.push(info[4]);
  }
  const total = dataBlockSizes.reduce((a, b) => a + b, 0);
  const dataBits = Array.from(bitstring);
  const dataBytes = [];
  for (let i = 0; i < dataBits.length - (dataBits.length % 8); i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j += 1) v = v * 2 + Number(dataBits[i + j]);
    dataBytes.push(v);
  }
  if (dataBytes.length > total) throw new Error('QR_TOO_LARGE');
  const dataBlocks = [];
  let offset = 0;
  for (const size of dataBlockSizes) {
    dataBlocks.push(dataBytes.slice(offset, offset + size));
    offset += size;
  }
  if (offset < total) {
    // Pad any missing tail with zero bytes (data is always padded to full capacity)
    const lastBlock = dataBlocks[dataBlocks.length - 1];
    while (lastBlock.length < dataBlockSizes[dataBlockSizes.length - 1]) lastBlock.push(0);
  }
  const errorBlocks = dataBlocks.map((block, i) => makeErrorBlock(block, i, version));
  const dataBuffer = [];
  const largest = Math.max(info[2], info[4]) + info[0];
  for (let i = 0; i < largest; i += 1) {
    for (const block of dataBlocks) {
      if (i < block.length) dataBuffer.push(block[i]);
    }
  }
  for (let i = 0; i < info[0]; i += 1) {
    for (const block of errorBlocks) dataBuffer.push(block[i]);
  }
  return dataBuffer;
}

function makeTemplate(n, version) {
  const grid = [];
  for (let i = 0; i < n; i += 1) grid.push(new Array(n).fill(' '));

  // add_detection_pattern
  for (let i = 0; i < 7; i += 1) {
    const inv = n - i - 1;
    for (const j of [0, 6, n - 1, n - 7]) {
      grid[j][i] = 1;
      grid[i][j] = 1;
      grid[inv][j] = 1;
      grid[j][inv] = 1;
    }
  }
  for (let i = 1; i <= 5; i += 1) {
    const inv = n - i - 1;
    for (const j of [1, 5, n - 2, n - 6]) {
      grid[j][i] = 0;
      grid[i][j] = 0;
      grid[inv][j] = 0;
      grid[j][inv] = 0;
    }
  }
  for (let i = 2; i <= 4; i += 1) {
    for (let j = 2; j <= 4; j += 1) {
      const inv = n - i - 1;
      grid[i][j] = 1;
      grid[inv][j] = 1;
      grid[j][inv] = 1;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    const inv = n - i - 1;
    for (const j of [7, n - 8]) {
      grid[i][j] = 0;
      grid[j][i] = 0;
      grid[inv][j] = 0;
      grid[j][inv] = 0;
    }
  }
  // Remove the lower-right box (pyqrcode draws it, then clears it)
  for (let i = n - 8; i < n; i += 1) {
    for (let j = n - 8; j < n; j += 1) {
      grid[i][j] = ' ';
    }
  }
  // Timing pattern (cells (i, 6) and (6, i) for i in 8..n-9)
  let bit = 1;
  for (let i = 8; i < n - 8; i += 1) {
    grid[i][6] = bit;
    grid[6][i] = bit;
    bit = 1 - bit;
  }
  // Dark module at (n-8, 8)
  grid[n - 8][8] = 1;

  // add_position_pattern (alignment patterns)
  const coords = ALIGNMENT[version];
  if (coords.length > 0) {
    const minC = coords[0];
    const maxC = coords[coords.length - 1];
    for (const i of coords) {
      for (const j of coords) {
        if ((i === minC && j === minC) || (i === minC && j === maxC) || (i === maxC && j === minC)) continue;
        // center black
        grid[i][j] = 1;
        // white box
        for (const x of [-1, 1]) {
          grid[i + x][j + x] = 0;
          grid[i + x][j] = 0;
          grid[i][j + x] = 0;
          grid[i - x][j + x] = 0;
          grid[i + x][j - x] = 0;
        }
        // black box
        for (const x of [-2, 2]) {
          for (const y of [0, -1, 1]) {
            grid[i + x][j + x] = 1;
            grid[i + x][j + y] = 1;
            grid[i + y][j + x] = 1;
            grid[i - x][j + x] = 1;
            grid[i + x][j - x] = 1;
          }
        }
      }
    }
  }

  return grid;
}

function placeFormatInfo(grid, typeBits) {
  const n = grid.length;
  const field = typeBits.split('');
  for (let i = 0; i < 7; i += 1) {
    const bit = Number(field[i]);
    if (i < 6) grid[8][i] = bit;
    else grid[8][i + 1] = bit;
    if (-8 < -(i + 1)) grid[n - (i + 1)][8] = bit;
  }
  for (let i = -8; i < 0; i += 1) {
    const bit = Number(field[i + 15]);
    grid[8][n + i] = bit;
    const k = -i;
    if (k > 6) grid[k][8] = bit;
    else grid[k - 1][8] = bit;
  }
}

function makeMask(template, typeBits, dataBits, maskIndex) {
  const n = template.length;
  const grid = template.map((row) => row.slice());
  placeFormatInfo(grid, typeBits);
  const pattern = MASK_PATTERNS[maskIndex];
  let bitIndex = 0;
  let rs = 0; // cycle index (period 2) for row_start/row_stop/direction
  for (let baseColumn = n - 1; baseColumn > 0; baseColumn -= 2) {
    let column = baseColumn;
    if (column <= 6) column -= 1;
    const colPair = [column, column - 1];
    const rowStart = rs % 2 === 0 ? n - 1 : 0;
    const rowStop = rs % 2 === 0 ? -1 : n;
    const direction = rs % 2 === 0 ? -1 : 1;
    rs += 1;
    for (let row = rowStart; row !== rowStop; row += direction) {
      for (let i = 0; i < 2; i += 1) {
        const col = colPair[i];
        if (grid[row][col] !== ' ') continue;
        let bit;
        if (bitIndex < dataBits.length) {
          bit = Number(dataBits[bitIndex]);
          bitIndex += 1;
        } else {
          bit = 0;
        }
        grid[row][col] = pattern(row, col) ? bit ^ 1 : bit;
      }
    }
  }
  return grid;
}

function penalty(mask) {
  const n = mask.length;
  let score = 0;
  // Rule 1: runs of five or more same color
  // (faithful to pyqrcode: current carries across rows and across the row/column phases)
  let current = mask[0][0];
  let counter = 0;
  let total = 0;
  for (let row = 0; row < n; row += 1) {
    counter = 0;
    for (let col = 0; col < n; col += 1) {
      const bit = mask[row][col];
      if (bit === current) counter += 1;
      else {
        if (counter >= 5) total += (counter - 5) + 3;
        counter = 1;
        current = bit;
      }
    }
    if (counter >= 5) total += (counter - 5) + 3;
  }
  for (let col = 0; col < n; col += 1) {
    counter = 0;
    for (let row = 0; row < n; row += 1) {
      const bit = mask[row][col];
      if (bit === current) counter += 1;
      else {
        if (counter >= 5) total += (counter - 5) + 3;
        counter = 1;
        current = bit;
      }
    }
    if (counter >= 5) total += (counter - 5) + 3;
  }
  score += total;
  // Rule 2: 2x2 blocks
  let count = 0;
  for (let i = 0; i < n - 1; i += 1) {
    for (let j = 0; j < n - 1; j += 1) {
      if (mask[i][j] === mask[i + 1][j] && mask[i][j] === mask[i][j + 1] && mask[i][j] === mask[i + 1][j + 1]) count += 1;
    }
  }
  score += count * 3;
  // Rule 3: finder-like patterns
  const patterns = [[0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1], [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0]];
  let nmatches = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      for (const pattern of patterns) {
        let match = true;
        for (let p = 0; p < pattern.length; p += 1) {
          const k = j + p;
          if (k >= n || mask[i][k] !== pattern[p]) { match = false; break; }
        }
        if (match) nmatches += 1;
        match = true;
        for (let p = 0; p < pattern.length; p += 1) {
          const k = j + p;
          if (k >= n || mask[k][i] !== pattern[p]) { match = false; break; }
        }
        if (match) nmatches += 1;
      }
    }
  }
  score += nmatches * 40;
  // Rule 4: balance
  let nblack = 0;
  for (const row of mask) for (const bit of row) nblack += bit;
  const totalPixels = n * n;
  const ratio = nblack / totalPixels;
  const percent = (ratio * 100) - 50;
  score += Math.floor(Math.abs(Math.trunc(percent)) / 5 * 10);
  return score;
}

export function generateQr(payload) {
  const bytes = Array.from(new TextEncoder().encode(payload));
  if (bytes.length > DATA_CAPACITY[6]) throw new Error('QR_TOO_LARGE');
  const version = chooseVersion(bytes.length);
  const n = SIZES[version];
  const masks = [];
  const scores = [];
  const bits = dataBits(payload, version);
  const codewords = buildCodewordStream(version, bits);
  const dataBitsString = codewords.map((b) => binaryString(b, 8)).join('');
  const template = makeTemplate(n, version);

  for (let mask = 0; mask < 8; mask += 1) {
    const typeBits = TYPE_BITS[mask];
    const grid = makeMask(template, typeBits, dataBitsString, mask);
    masks.push(grid);
    scores.push(penalty(grid));
  }
  let best = 0;
  for (let i = 1; i < scores.length; i += 1) if (scores[i] < scores[best]) best = i;
  const grid = masks[best];
  return { grid, mask: best, version, size: n, scores, grids: masks };
}

export function qrToSvg(payload, opts = {}) {
  const { grid, version, size } = generateQr(payload);
  const scale = opts.scale || 8;
  const quiet = 4;
  const total = (quiet * 2 + size) * scale;
  const rects = [];
  for (let i = 0; i < size; i += 1) {
    for (let j = 0; j < size; j += 1) {
      if (grid[i][j] === 1) {
        rects.push('M ' + ((j + quiet) * scale) + ' ' + ((i + quiet) * scale) + 'h ' + scale + 'v ' + scale + 'h -' + scale + 'z');
      }
    }
  }
  const path = rects.join(' ');
  const svg = '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" width="' + total + '" height="' + total + '">\n<rect width="' + total + '" height="' + total + '" fill="#ffffff"/>\n<path d="' + path + '" fill="#000000"/>\n</svg>\n';
  return { svg, size: total, version, modules: size };
}

export function qrSvgBytes(payload, opts) {
  return new TextEncoder().encode(qrToSvg(payload, opts).svg);
}
