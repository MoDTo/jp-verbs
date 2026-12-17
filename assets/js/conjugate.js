// Verb conjugation rules and helper functions

const I = { う: "い", く: "き", ぐ: "ぎ", す: "し", つ: "ち", ぬ: "に", ぶ: "び", む: "み", る: "り" };
const A = { う: "わ", く: "か", ぐ: "が", す: "さ", つ: "た", ぬ: "な", ぶ: "ば", む: "ま", る: "ら" };
const T = { う: "って", つ: "って", る: "って", む: "んで", ぶ: "んで", ぬ: "んで", く: "いて", ぐ: "いで", す: "して" };
const O = { う: "お", く: "こ", ぐ: "ご", す: "そ", つ: "と", ぬ: "の", ぶ: "ぼ", む: "も", る: "ろ" };
const E = { う: "え", く: "け", ぐ: "げ", す: "せ", つ: "て", ぬ: "ね", ぶ: "べ", む: "め", る: "れ" };

const stem = (v) => v.k.slice(0, -1);
const last = (v) => v.k.slice(-1);

export const masu = (v) =>
  v.g === 3 ? (v.k === "する" ? "します" : "きます") : v.g === 2 ? stem(v) + "ます" : stem(v) + I[last(v)] + "ます";

export const te = (v) =>
  v.o && v.o.te
    ? v.o.te
    : v.g === 3
      ? (v.k === "する" ? "して" : "きて")
      : v.g === 2
        ? stem(v) + "て"
        : stem(v) + T[last(v)];

export const ta = (v) => te(v).replace(/て$/, "た").replace(/で$/, "だ");

export const nai = (v) =>
  v.o && v.o.nai
    ? v.o.nai
    : v.g === 3
      ? (v.k === "する" ? "しない" : "こない")
      : v.g === 2
        ? stem(v) + "ない"
        : stem(v) + A[last(v)] + "ない";

export const teiru = (v) => te(v) + "います";
export const ms = (v) => masu(v).slice(0, -2);

export const ba = (v) =>
  v.g === 3 ? (v.k === "する" ? "すれば" : "くれば") : v.g === 2 ? stem(v) + "れば" : stem(v) + E[last(v)] + "ば";

export const vol = (v) =>
  v.g === 3 ? (v.k === "する" ? "しよう" : "こよう") : v.g === 2 ? stem(v) + "よう" : stem(v) + O[last(v)] + "う";

export const pot = (v) =>
  v.g === 3 ? (v.k === "する" ? "できる" : "こられる") : v.g === 2 ? stem(v) + "られる" : stem(v) + E[last(v)] + "る";

// Mapping from lesson key to conjugation function
export const conjugators = {
  masu,
  te,
  teiru,
  nai,
  ta,
  masen: (v) => ms(v) + "ません",
  mashita: (v) => ms(v) + "ました",
  masendeshita: (v) => ms(v) + "ませんでした",
  mashou: (v) => ms(v) + "ましょう",
  tai: (v) => ms(v) + "たい",
  nakatta: (v) => nai(v).replace(/い$/, "かった"),
  nakereba: (v) => nai(v).replace(/い$/, "ければなりません"),
  naide: (v) => nai(v) + "でください",
  tekudasai: (v) => te(v) + "ください",
  temoii: (v) => te(v) + "もいいです",
  tewa: (v) => te(v) + "はいけません",
  koto: (v) => v.k + "ことができます",
  takoto: (v) => ta(v) + "ことがあります",
  nagara: (v) => ms(v) + "ながら",
  ba,
  vol,
  pot,
};

export const grpName = {
  1: "กลุ่ม 1 (ผันแถวเสียง)",
  2: "กลุ่ม 2 (ตัด る)",
  3: "กลุ่ม 3 (คำพิเศษ)",
};
