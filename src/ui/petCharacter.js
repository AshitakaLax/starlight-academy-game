const SPECIES_DEFAULTS = Object.freeze({
  pegasus: Object.freeze({ primaryColor: "#fffaf3", secondaryColor: "#b99bd0", accentColor: "#e8c879" }),
  phoenix: Object.freeze({ primaryColor: "#f4a45d", secondaryColor: "#c95850", accentColor: "#ffdf8a" }),
  "nymph-kitten": Object.freeze({ primaryColor: "#b5a3c9", secondaryColor: "#756589", accentColor: "#e6c98b" })
});

const EYE_COLOR = "#3b2d48";
const BLUSH_COLOR = "#f4a3bd";
const MOUTH_COLOR = "#c4607f";
const SPARKLE_PATH = "M0-6L1.6-1.6L6 0L1.6 1.6L0 6L-1.6 1.6L-6 0L-1.6-1.6Z";
const HEART_PATH = "M0 4.5C-5-1-7.5-3.5-5.5-6.2C-3.8-8.2-1.2-7.6 0-5.3C1.2-7.6 3.8-8.2 5.5-6.2C7.5-3.5 5-1 0 4.5Z";

/**
 * An element that CSS animates must not carry its own SVG `transform`
 * attribute, because the animated CSS transform replaces it. Moving parts
 * are therefore wrappers around children that hold their own position.
 */
function sparkle(x, y, scale, fill, className) {
  return '<g class="' + className + '"><path d="' + SPARKLE_PATH + '" transform="translate(' + x + " " + y + ") scale(" + scale + ')" fill="' + fill + '" stroke="none"/></g>';
}

function heart(x, y, scale, className) {
  return '<g class="' + className + '"><path d="' + HEART_PATH + '" transform="translate(' + x + " " + y + ") scale(" + scale + ')" fill="#ee8fa8" stroke="#b96b8a" stroke-width="1.2"/></g>';
}

function eyePair(eyes) {
  return eyes.map(([x, y]) => '<ellipse class="pet-character-eye" cx="' + x + '" cy="' + y + '" rx="5" ry="6.5" fill="' + EYE_COLOR + '" stroke="none"/>'
    + '<circle cx="' + (x + 1.8) + '" cy="' + (y - 2.6) + '" r="2" fill="#fff" stroke="none"/>'
    + '<circle cx="' + (x - 1.4) + '" cy="' + (y + 2.8) + '" r="1" fill="#fff" stroke="none"/>').join("");
}

function happyEyes(eyes) {
  return eyes.map(([x, y]) => '<path d="M' + (x - 5.5) + " " + (y + 1) + " Q" + x + " " + (y - 6) + " " + (x + 5.5) + " " + (y + 1) + '"/>').join("");
}

function cheeks(points) {
  return points.map(([x, y]) => '<ellipse cx="' + x + '" cy="' + y + '" rx="5.5" ry="3.3" fill="' + BLUSH_COLOR + '" stroke="none" opacity=".75"/>').join("");
}

/** The parts of each species. Faces share one structure so every pet can blink, smile and chomp. */
const SPECIES_ART = Object.freeze({
  pegasus: Object.freeze({
    outline: "#6f5a7e",
    mouth: Object.freeze([148, 79]),
    headTop: Object.freeze([124, 38]),
    headAnchor: "translate(119 36) rotate(-12) scale(.62)",
    neckAnchor: "translate(121 91)",
    ambient: [
      sparkle(32, 42, 0.9, "var(--pet-accent)", "pet-character-mote pet-character-mote--1"),
      sparkle(160, 34, 0.75, "var(--pet-accent)", "pet-character-mote pet-character-mote--2"),
      sparkle(22, 74, 0.7, "#fff", "pet-character-mote pet-character-mote--3"),
      '<g class="pet-character-mote pet-character-mote--4"><path d="M140 118a6 6 0 0 1 10-5a7 7 0 0 1 13 3a5 5 0 0 1-1 10H143a5 5 0 0 1-3-8Z" fill="#fff" stroke="#d9cde6" stroke-width="1.4"/></g>'
    ].join(""),
    tail: '<path d="M58 92C44 82 29 88 31 103C32 115 44 121 53 113C45 112 41 104 47 98C50 104 56 104 61 100Z" fill="var(--pet-secondary)"/><path d="M39 98Q37 107 44 111" fill="none" stroke="#fff" stroke-width="2.4" opacity=".7"/>',
    farWing: '<path d="M106 80C106 60 90 44 70 42Q68 52 76 56Q74 64 84 66Q84 74 94 74Q96 80 106 80Z" fill="var(--pet-secondary)"/><path d="M106 80C106 60 90 44 70 42Q68 52 76 56Q74 64 84 66Q84 74 94 74Q96 80 106 80Z" fill="#3b2a4a" stroke="none" opacity=".16"/>',
    body: [
      '<rect x="60" y="104" width="10" height="25" rx="5" fill="var(--pet-primary)"/><rect x="98" y="104" width="10" height="25" rx="5" fill="var(--pet-primary)"/>',
      '<rect x="60" y="104" width="10" height="25" rx="5" fill="#3b2a4a" stroke="none" opacity=".1"/><rect x="98" y="104" width="10" height="25" rx="5" fill="#3b2a4a" stroke="none" opacity=".1"/>',
      '<rect x="71" y="106" width="10" height="25" rx="5" fill="var(--pet-primary)"/><rect x="109" y="106" width="10" height="25" rx="5" fill="var(--pet-primary)"/>',
      '<path d="M60 124h10v2a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3Z M98 124h10v2a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3Z M71 126h10v2a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3Z M109 126h10v2a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3Z" fill="var(--pet-secondary)"/>',
      '<path d="M103 94C103 80 110 71 118 67L133 76C125 84 121 95 119 105Z" fill="var(--pet-primary)"/>',
      '<ellipse cx="88" cy="98" rx="34" ry="21" fill="var(--pet-primary)"/>',
      '<ellipse cx="92" cy="105" rx="20" ry="8" fill="#fff" stroke="none" opacity=".4"/>'
    ].join(""),
    head: [
      '<path d="M114 42C101 46 97 60 101 70C95 77 97 87 104 91C106 81 110 75 115 71Z" fill="var(--pet-secondary)"/>',
      '<g class="pet-character-ear"><path d="M115 45C111 33 117 26 124 29C127 35 127 40 125 46Z" fill="var(--pet-primary)"/><path d="M117.5 41C116.5 35 119.5 31.5 122 33C123.5 37 123 40 121.5 43Z" fill="' + BLUSH_COLOR + '" stroke="none"/></g>',
      '<path d="M124 38C138 38 146 48 147 57C154 59 158 65 157 72C156 80 148 84 140 83C132 84 124 84 116 80C106 75 103 64 105 55C107 45 114 38 124 38Z" fill="var(--pet-primary)"/>',
      '<path d="M119 39C125 32 137 33 139 43C133 40 130 44 128 48C126 42 122 42 119 39Z" fill="var(--pet-secondary)"/>',
      '<ellipse cx="151" cy="69" rx="1.7" ry="1.3" fill="#8b6478" stroke="none"/>'
    ].join(""),
    eyes: Object.freeze([[132, 60]]),
    cheeks: Object.freeze([[137, 72]]),
    mouthClosed: '<path d="M144 77Q148 80 152 76" fill="none" stroke-width="2"/>',
    mouthOpen: '<path d="M143 76Q148 87 153 75Z" fill="' + MOUTH_COLOR + '" stroke-width="1.8"/>',
    nearWing: '<path d="M96 86C96 66 80 50 60 48Q58 58 66 62Q64 70 74 72Q74 80 84 80Q86 86 96 86Z" fill="var(--pet-secondary)"/><path d="M68 55Q80 62 89 76M78 53Q87 62 93 77" fill="none" stroke="#fff" stroke-width="2.6" opacity=".75"/>'
  }),
  phoenix: Object.freeze({
    outline: "#8f4f55",
    mouth: Object.freeze([142, 66]),
    headTop: Object.freeze([116, 40]),
    headAnchor: "translate(109 44) rotate(-14) scale(.58)",
    neckAnchor: "translate(112 85)",
    ambient: [
      '<g class="pet-character-mote pet-character-mote--1"><circle cx="38" cy="112" r="3" fill="var(--pet-accent)" stroke="none"/></g>',
      '<g class="pet-character-mote pet-character-mote--2"><circle cx="152" cy="104" r="2.4" fill="var(--pet-secondary)" stroke="none"/></g>',
      '<g class="pet-character-mote pet-character-mote--3"><circle cx="150" cy="38" r="2.8" fill="var(--pet-accent)" stroke="none"/></g>',
      sparkle(30, 46, 0.75, "var(--pet-accent)", "pet-character-mote pet-character-mote--4")
    ].join(""),
    tail: [
      '<path d="M74 94C61 85 49 70 51 53C61 64 70 77 78 90Z" fill="var(--pet-secondary)"/>',
      '<path d="M71 101C56 100 40 93 30 80C46 82 60 88 73 95Z" fill="var(--pet-accent)"/>',
      '<path d="M72 108C58 113 42 113 31 105C45 102 59 100 72 102Z" fill="var(--pet-secondary)"/>',
      '<path d="M56 62Q62 74 70 84M38 84Q52 90 64 94" fill="none" stroke="var(--pet-accent)" stroke-width="2.4" opacity=".9"/>'
    ].join(""),
    farWing: '<path d="M96 76C94 58 80 44 60 42Q60 52 68 56Q66 64 76 66Q78 74 88 76Z" fill="var(--pet-secondary)"/><path d="M96 76C94 58 80 44 60 42Q60 52 68 56Q66 64 76 66Q78 74 88 76Z" fill="#3b2020" stroke="none" opacity=".15"/>',
    body: [
      '<path d="M85 117L83 128M79 129H89M101 117L103 128M99 129H109" fill="none" stroke="#c9733f" stroke-width="3.6"/>',
      '<ellipse cx="93" cy="96" rx="29" ry="26" fill="var(--pet-primary)"/>',
      '<ellipse cx="101" cy="104" rx="16" ry="14" fill="var(--pet-accent)" stroke="none" opacity=".6"/>'
    ].join(""),
    head: [
      '<g class="pet-character-crest"><path d="M103 48C95 42 93 34 97 27C101 35 107 38 109 44Z" fill="var(--pet-secondary)"/><path d="M109 45C103 33 107 23 113 18C113 28 119 31 119 41Z" fill="var(--pet-secondary)"/><path d="M117 43C117 31 125 25 131 25C127 33 129 39 125 45Z" fill="var(--pet-accent)"/></g>',
      '<circle cx="117" cy="62" r="21" fill="var(--pet-primary)"/>'
    ].join(""),
    eyes: Object.freeze([[125, 58]]),
    cheeks: Object.freeze([[126, 71]]),
    mouthClosed: '<path d="M135 57L150 63L135 70Z" fill="var(--pet-accent)" stroke-width="2"/>',
    mouthOpen: '<path d="M135 63L141 69L135 71Z" fill="' + MOUTH_COLOR + '" stroke="none"/><path d="M135 56L151 60L136 64Z M136 67L148 72L135 73Z" fill="var(--pet-accent)" stroke-width="1.8"/>',
    nearWing: '<path d="M103 86C93 78 75 80 64 92C70 92 72 96 70 100C76 98 80 102 80 106C86 102 92 104 94 108C100 102 105 94 103 86Z" fill="var(--pet-secondary)"/><path d="M98 88Q84 88 74 96M99 94Q90 96 84 102" fill="none" stroke="var(--pet-accent)" stroke-width="2.4"/>'
  }),
  "nymph-kitten": Object.freeze({
    outline: "#655478",
    wingsBehind: true,
    mouth: Object.freeze([90, 86]),
    headTop: Object.freeze([90, 43]),
    headAnchor: "translate(90 44) scale(.68)",
    neckAnchor: "translate(90 95)",
    ambient: [
      '<g class="pet-character-mote pet-character-mote--1"><circle cx="34" cy="44" r="3" fill="var(--pet-accent)" stroke="none"/><circle cx="34" cy="44" r="6" fill="var(--pet-accent)" stroke="none" opacity=".3"/></g>',
      '<g class="pet-character-mote pet-character-mote--2"><circle cx="148" cy="40" r="2.6" fill="var(--pet-accent)" stroke="none"/><circle cx="148" cy="40" r="5.5" fill="var(--pet-accent)" stroke="none" opacity=".3"/></g>',
      '<g class="pet-character-mote pet-character-mote--3"><path d="M152 116c4-6 10-4 9 1c-1 4-6 5-9-1Z" fill="' + BLUSH_COLOR + '" stroke="none"/></g>',
      sparkle(28, 112, 0.7, "#fff", "pet-character-mote pet-character-mote--4")
    ].join(""),
    tail: '<path d="M112 118C132 120 145 107 141 91C138 80 127 80 127 88C127 94 134 94 134 89" fill="none" stroke="var(--pet-secondary)" stroke-width="9"/><path d="M127 88C127 94 134 94 134 89" fill="none" stroke="var(--pet-accent)" stroke-width="9"/>',
    farWing: '<path d="M74 92C60 76 40 68 33 80C28 93 50 101 74 98Z M74 102C62 106 49 117 56 124C64 129 73 117 77 106Z" fill="var(--pet-secondary)" fill-opacity=".55"/><path d="M40 80Q44 76 50 77M60 121Q59 116 63 113" fill="none" stroke="#fff" stroke-width="2.6" opacity=".85"/><path d="M46 85q8 6 18 8M62 120q4-6 10-10" fill="none" stroke="var(--pet-accent)" stroke-width="2.2"/>',
    nearWing: '<path d="M106 92C120 76 140 68 147 80C152 93 130 101 106 98Z M106 102C118 106 131 117 124 124C116 129 107 117 103 106Z" fill="var(--pet-secondary)" fill-opacity=".55"/><path d="M140 80Q136 76 130 77M120 121Q121 116 117 113" fill="none" stroke="#fff" stroke-width="2.6" opacity=".85"/><path d="M134 85q-8 6-18 8M118 120q-4-6-10-10" fill="none" stroke="var(--pet-accent)" stroke-width="2.2"/>',
    body: [
      '<ellipse cx="90" cy="109" rx="25" ry="20" fill="var(--pet-primary)"/>',
      '<ellipse cx="90" cy="114" rx="13" ry="10" fill="#fff" stroke="none" opacity=".35"/>',
      '<ellipse cx="80" cy="127" rx="7.5" ry="5" fill="var(--pet-primary)"/><ellipse cx="100" cy="127" rx="7.5" ry="5" fill="var(--pet-primary)"/>',
      '<path d="M77.5 127v2.4M80.5 127v2.8M83.5 127v2.4M97.5 127v2.4M100.5 127v2.8M103.5 127v2.4" fill="none" stroke-width="1.4"/>'
    ].join(""),
    head: [
      '<g class="pet-character-ear pet-character-ear--left"><path d="M62 56C58 40 62 26 70 22C78 30 82 40 82 48Z" fill="var(--pet-primary)"/><path d="M66.5 49C64.5 40 66.5 32 70 29C74.5 35 76.5 41 76.5 46.5Z" fill="' + BLUSH_COLOR + '" stroke="none"/></g>',
      '<g class="pet-character-ear pet-character-ear--right"><path d="M118 56C122 40 118 26 110 22C102 30 98 40 98 48Z" fill="var(--pet-primary)"/><path d="M113.5 49C115.5 40 113.5 32 110 29C105.5 35 103.5 41 103.5 46.5Z" fill="' + BLUSH_COLOR + '" stroke="none"/></g>',
      '<ellipse cx="90" cy="70" rx="33" ry="27" fill="var(--pet-primary)"/>',
      '<path d="M90 47L91.3 50.7L95 52L91.3 53.3L90 57L88.7 53.3L85 52L88.7 50.7Z" fill="var(--pet-accent)" stroke="none"/>',
      '<path d="M88 79.5H92.5L90.2 82.5Z" fill="#d98eaa" stroke="none"/>',
      '<path d="M62 80L49 77M62 84L49 87M118 80L131 77M118 84L131 87" fill="none" stroke-width="1.3" opacity=".55"/>'
    ].join(""),
    eyes: Object.freeze([[78, 70], [102, 70]]),
    cheeks: Object.freeze([[67, 80], [113, 80]]),
    mouthClosed: '<path d="M84 84Q87 88 90.2 84Q93.4 88 96.4 84" fill="none" stroke-width="1.8"/>',
    mouthOpen: '<path d="M85 84Q90.2 95 95.4 84Z" fill="' + MOUTH_COLOR + '" stroke-width="1.6"/>'
  })
});

const ACCESSORY_THEME_COLORS = Object.freeze({
  silver: "#d8cbe5",
  lavender: "#c8a8de",
  moonlight: "#d7d1f2",
  starlight: "#f0c979",
  moonbeam: "#df9cbd",
  forest: "#9cc4a2",
  ocean: "#8fbfe0",
  sunrise: "#f4b37a",
  rose: "#e79bbb",
  golden: "#e8c879"
});

function resolveAccessoryColors(accessories) {
  const selected = new Map();
  if (Array.isArray(accessories)) {
    for (const item of accessories) {
      if (!item || !["head", "accessory"].includes(item.slot)) continue;
      const color = Object.hasOwn(ACCESSORY_THEME_COLORS, item.theme)
        ? ACCESSORY_THEME_COLORS[item.theme]
        : "#e8c879";
      selected.set(item.slot, color);
    }
  }
  return selected;
}

/** Headwear rides inside the head group, so it tilts and bounces with the pet. */
function createHeadAccessoryMarkup(art, color) {
  if (!color) return "";
  return '<g transform="' + art.headAnchor + '"><g class="pet-character-accessory pet-character-accessory--head" data-pet-accessory="head" stroke="#8b7295" stroke-width="1.8" stroke-linejoin="round"><path d="M-17 7L-13-4L-5 2L0-10L6 2L14-4L18 7Z" fill="' + color + '"/><path d="M-17 8H18" fill="none" stroke="#8b7295" stroke-width="2.3"/><circle cx="0" cy="-4" r="2.4" fill="#fff8e8" stroke="none"/></g></g>';
}

function createNeckAccessoryMarkup(art, color) {
  if (!color) return "";
  return '<g transform="' + art.neckAnchor + '"><g class="pet-character-accessory pet-character-accessory--neck" data-pet-accessory="accessory"><path d="M-10-5Q0 4 10-5" fill="none" stroke="' + color + '" stroke-width="2.8" stroke-linecap="round"/><path d="M0 0L5 6L0 14L-5 6Z" fill="' + color + '" stroke="#8b7295" stroke-width="1.5"/><circle cx="0" cy="5" r="1.5" fill="#fff8e8" stroke="none"/></g></g>';
}

/**
 * One-shot effects for each reaction, placed around the species' mouth and head.
 * Every piece is hidden unless its reaction is playing.
 */
function createEffectsMarkup(art) {
  const [mouthX, mouthY] = art.mouth;
  const [topX, topY] = art.headTop;
  const feeding = [
    '<g class="pet-character-fx pet-character-treat"><g transform="translate(' + mouthX + " " + (mouthY - 2) + ')"><circle r="6.5" fill="#f2c27b" stroke="#b9824a" stroke-width="1.5"/><circle cx="-2.2" cy="-1.5" r="1.2" fill="#8a5a3a"/><circle cx="2.4" cy="1.2" r="1.2" fill="#8a5a3a"/><circle cx="-.4" cy="3" r="1" fill="#8a5a3a"/></g></g>',
    heart(topX + 16, topY + 2, 1.15, "pet-character-fx pet-character-fx--rise pet-character-fx--1"),
    heart(topX - 4, topY - 4, 0.85, "pet-character-fx pet-character-fx--rise pet-character-fx--2"),
    heart(topX + 30, topY + 14, 0.7, "pet-character-fx pet-character-fx--rise pet-character-fx--3")
  ].join("");
  const grooming = [
    '<g class="pet-character-fx pet-character-brush"><g transform="translate(' + (topX - 18) + " " + (topY + 30) + ') rotate(-25)"><rect x="-3" y="0" width="6" height="18" rx="3" fill="#c8a8de" stroke="#8b7295" stroke-width="1.4"/><rect x="-9" y="-9" width="18" height="10" rx="4" fill="#f7eefc" stroke="#8b7295" stroke-width="1.4"/><path d="M-6-9v-4M-2-9v-4.5M2-9v-4.5M6-9v-4" stroke="#8b7295" stroke-width="1.3" stroke-linecap="round"/></g></g>',
    sparkle(topX + 22, topY - 4, 1.2, "#f4d57e", "pet-character-fx pet-character-fx--twinkle pet-character-fx--1"),
    sparkle(topX - 30, topY + 20, 1, "#f4d57e", "pet-character-fx pet-character-fx--twinkle pet-character-fx--2"),
    sparkle(topX + 30, topY + 50, 0.85, "#fff", "pet-character-fx pet-character-fx--twinkle pet-character-fx--3"),
    sparkle(topX - 52, topY + 62, 0.9, "#f4d57e", "pet-character-fx pet-character-fx--twinkle pet-character-fx--4")
  ].join("");
  const confetti = [
    ["#ee8fa8", -46, 54], ["#f4d57e", 40, 50], ["#9cc4a2", -30, 14], ["#8fbfe0", 34, 6], ["#c8a8de", 6, -8]
  ].map(([color, dx, dy], index) => '<g class="pet-character-fx pet-character-confetti pet-character-fx--' + (index + 1) + '" style="--fx-x:' + -dx + "px;--fx-y:" + -dy + 'px"><rect x="' + (90 + dx) + '" y="' + (70 + dy) + '" width="5" height="8" rx="1.5" fill="' + color + '" stroke="none"/></g>').join("");
  const play = [
    '<g class="pet-character-fx pet-character-ribbon"><path d="M21 112Q2 78 32 67Q53 58 58 83Q61 102 40 99Q29 98 32 86" fill="none" stroke="#df8fb5" stroke-width="4" stroke-linecap="round"/><path d="M21 112q-11-8-16 0q7 12 16 0q9 12 16 0q-6-9-16 0Z" fill="#df8fb5" stroke="#b96e9c" stroke-width="1.5"/></g>',
    confetti
  ].join("");
  const pat = [
    heart(topX + 18, topY - 2, 1.3, "pet-character-fx pet-character-fx--rise pet-character-fx--1"),
    sparkle(topX - 16, topY - 2, 0.9, "#f4d57e", "pet-character-fx pet-character-fx--twinkle pet-character-fx--2"),
    heart(topX - 26, topY + 16, 0.8, "pet-character-fx pet-character-fx--rise pet-character-fx--3")
  ].join("");
  return '<g class="pet-character-effect pet-character-effect--feeding">' + feeding + '</g>'
    + '<g class="pet-character-effect pet-character-effect--grooming">' + grooming + '</g>'
    + '<g class="pet-character-effect pet-character-effect--play">' + play + '</g>'
    + '<g class="pet-character-effect pet-character-effect--pat">' + pat + '</g>';
}

function createRigMarkup(art, accessoryColors) {
  const face = [
    '<g class="pet-character-face">',
    '<g class="pet-character-eyes-open">', eyePair(art.eyes), '</g>',
    '<g class="pet-character-eyes-happy" fill="none" stroke="', EYE_COLOR, '" stroke-width="2.8">', happyEyes(art.eyes), '</g>',
    cheeks(art.cheeks),
    '<g class="pet-character-mouth-closed">', art.mouthClosed, '</g>',
    '<g class="pet-character-mouth-open">', art.mouthOpen, '</g>',
    '</g>'
  ].join("");
  const farWing = '<g class="pet-character-wing pet-character-wing--far">' + art.farWing + '</g>';
  const nearWing = '<g class="pet-character-wing pet-character-wing--near">' + art.nearWing + '</g>';
  return [
    '<g class="pet-character-rig" stroke="', art.outline, '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">',
    '<g class="pet-character-tail">', art.tail, '</g>',
    farWing,
    art.wingsBehind ? nearWing : "",
    '<g class="pet-character-body">',
    art.body,
    '<g class="pet-character-head">', art.head, face, createHeadAccessoryMarkup(art, accessoryColors.get("head")), '</g>',
    createNeckAccessoryMarkup(art, accessoryColors.get("accessory")),
    '</g>',
    art.wingsBehind ? "" : nearWing,
    '</g>'
  ].join("");
}

const VALID_REACTIONS = new Set(["feeding", "grooming", "play", "pat"]);
const isHexColor = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

function resolvePalette(species, palette = {}) {
  const fallback = SPECIES_DEFAULTS[species];
  return Object.freeze({
    primaryColor: isHexColor(palette.primaryColor) ? palette.primaryColor.toLowerCase() : fallback.primaryColor,
    secondaryColor: isHexColor(palette.secondaryColor) ? palette.secondaryColor.toLowerCase() : fallback.secondaryColor,
    accentColor: isHexColor(palette.accentColor) ? palette.accentColor.toLowerCase() : fallback.accentColor
  });
}

/**
 * Build a self-contained, decorative SVG companion. Reactions are transient
 * presentation only; no animation state is written to the saved game model.
 */
export function createPetCharacterMarkup({ species, palette, reaction = "idle", accessories = [] } = {}) {
  if (!Object.hasOwn(SPECIES_ART, species)) {
    throw new TypeError("Pet character species is not supported: " + String(species));
  }
  const art = SPECIES_ART[species];
  const colors = resolvePalette(species, palette);
  const activeReaction = VALID_REACTIONS.has(reaction) ? reaction : "idle";
  return [
    '<svg class="pet-character-art pet-character-art--', species, '" viewBox="0 0 180 150" data-reaction="', activeReaction, '" style="--pet-primary:', colors.primaryColor, ';--pet-secondary:', colors.secondaryColor, ';--pet-accent:', colors.accentColor, '" aria-hidden="true" focusable="false">',
    '<ellipse class="pet-character-shadow" cx="90" cy="134" rx="42" ry="6" fill="#76627f" opacity=".14"/>',
    '<g class="pet-character-ambient">', art.ambient, '</g>',
    createRigMarkup(art, resolveAccessoryColors(accessories)),
    '<g class="pet-character-effects">', createEffectsMarkup(art), '</g>',
    '</svg>'
  ].join("");
}

const GREETINGS = Object.freeze([
  "wiggles with a happy giggle!",
  "does a bouncy little hop!",
  "nuzzles your hand. Hello, friend!",
  "sparkles with joy!"
]);

/** Status text for saying hi to a companion. It cycles through the greetings so repeated taps feel fresh. */
export function describePetGreeting(petTitle, greetingCount = 0) {
  const index = Number.isSafeInteger(greetingCount) && greetingCount >= 0 ? greetingCount % GREETINGS.length : 0;
  return String(petTitle) + " " + GREETINGS[index];
}

/**
 * Resolve a saved pet appearance into the exact colors and SVG used by the UI.
 * The returned palette ID is mirrored on the character stage for diagnostics
 * and browser-level verification.
 */
export function createPetCharacterPresentation(pet, reaction = "idle", accessories = []) {
  if (!pet || typeof pet.id !== "string" || !pet.id.startsWith("pet.")) {
    throw new TypeError("A registered pet is required to create its character presentation.");
  }
  const species = pet.id.slice("pet.".length);
  if (!Object.hasOwn(SPECIES_ART, species)) {
    throw new TypeError("Pet character species is not supported: " + species);
  }
  const palettes = Array.isArray(pet.appearancePalettes) ? pet.appearancePalettes : [];
  const selectedPalette = palettes.find((entry) => entry.id === pet.appearance?.paletteId)
    ?? palettes[0]
    ?? SPECIES_DEFAULTS[species];
  const paletteId = palettes.includes(selectedPalette) ? selectedPalette.id : "default";
  const colors = resolvePalette(species, selectedPalette);
  return Object.freeze({
    species,
    paletteId,
    palette: colors,
    markup: createPetCharacterMarkup({ species, palette: colors, reaction, accessories })
  });
}
