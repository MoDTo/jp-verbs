// Romaji to Hiragana converter

const rows = {
  "": "あいうえお",
  k: "かきくけこ",
  s: "さしすせそ",
  t: "たちつてと",
  n: "なにぬねの",
  h: "はひふへほ",
  m: "まみむめも",
  r: "らりるれろ",
  g: "がぎぐげご",
  z: "ざじずぜぞ",
  d: "だぢづでど",
  b: "ばびぶべぼ",
  p: "ぱぴぷぺぽ",
};

const M = {};
for (const c in rows) {
  [..."aiueo"].forEach((v, i) => {
    M[c + v] = rows[c][i];
  });
}

Object.assign(M, {
  ya: "や",
  yu: "ゆ",
  yo: "よ",
  wa: "わ",
  wo: "を",
  shi: "し",
  chi: "ち",
  tsu: "つ",
  fu: "ふ",
  ji: "じ",
});

const yo = {
  sh: "し",
  sy: "し",
  ch: "ち",
  ty: "ち",
  cy: "ち",
  j: "じ",
  jy: "じ",
  zy: "じ",
  ky: "き",
  gy: "ぎ",
  ny: "に",
  hy: "ひ",
  my: "み",
  ry: "り",
  by: "び",
  py: "ぴ",
};

for (const c in yo) {
  M[c + "a"] = yo[c] + "ゃ";
  M[c + "u"] = yo[c] + "ゅ";
  M[c + "o"] = yo[c] + "ょ";
}

/**
 * Converts romaji string into hiragana.
 * @param {string} s - Input romaji string
 * @param {boolean} fin - Whether the input is finalized (converts trailing 'n' to 'ん')
 * @returns {string}
 */
export function toKana(s, fin) {
  s = s.toLowerCase();
  let o = "";
  let i = 0;

  while (i < s.length) {
    const c = s[i];
    if (!/[a-z]/.test(c)) {
      o += c;
      i++;
      continue;
    }
    if (s.slice(i, i + 3) === "tch" || (c === s[i + 1] && !"aiueon".includes(c))) {
      o += "っ";
      i++;
      continue;
    }
    let hit = false;
    for (const L of [3, 2]) {
      const k = s.substr(i, L);
      if (M[k]) {
        o += M[k];
        i += L;
        hit = true;
        break;
      }
    }
    if (hit) continue;
    if (M[c]) {
      o += M[c];
      i++;
      continue;
    }
    if (c === "n") {
      // Handle 'nn' before vowels (e.g. konna -> こんな) vs standalone 'nn' -> ん
      if (s[i + 1] === "n") {
        o += "ん";
        i += i + 2 < s.length && "aiueoy".includes(s[i + 2]) ? 1 : 2;
        continue;
      }
      if (i + 1 < s.length ? !"aiueoy".includes(s[i + 1]) : fin) {
        o += "ん";
        i++;
        continue;
      }
    }
    o += c;
    i++;
  }
  return o;
}
