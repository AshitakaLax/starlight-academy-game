import test from "node:test";
import assert from "node:assert/strict";
import { createPetCharacterMarkup, createPetCharacterPresentation, describePetGreeting } from "../src/ui/petCharacter.js";
import { createGameStore } from "../src/core/state/createGameStore.js";
import { createInitialGameState } from "../src/core/state/actions.js";
import { createPetCatalog, defaultPetDefinitions } from "../src/gameplay/pets/petCatalog.js";
import { createInitialPetCollectionState } from "../src/gameplay/pets/petCollectionState.js";
import { createPetActionDefinitions } from "../src/gameplay/pets/petActions.js";
import { createPetCollectionService } from "../src/gameplay/pets/createPetCollectionService.js";

const palette = {
  primaryColor: "#eecfff",
  secondaryColor: "#8b6ca8",
  accentColor: "#f4d47d"
};

test("each companion receives its own animated SVG character", () => {
  const speciesMarkers = {
    pegasus: "pet-character-wing--near",
    phoenix: "pet-character-wing--far",
    "nymph-kitten": "pet-character-eye"
  };
  for (const [species, marker] of Object.entries(speciesMarkers)) {
    const markup = createPetCharacterMarkup({ species, palette });
    assert.match(markup, /^<svg class="pet-character-art/);
    assert.ok(markup.includes("pet-character-art--" + species));
    assert.ok(markup.includes(marker));
    assert.ok(markup.includes("--pet-primary:#eecfff"));
    assert.ok(markup.includes('data-reaction="idle"'));
    assert.ok(markup.includes("pet-character-effect--feeding"));
    assert.ok(markup.includes("pet-character-effect--grooming"));
    assert.ok(markup.includes("pet-character-effect--play"));
  }
});

test("care interactions and saying hi select distinct temporary character reactions", () => {
  for (const reaction of ["feeding", "grooming", "play", "pat"]) {
    const markup = createPetCharacterMarkup({ species: "pegasus", palette, reaction });
    assert.ok(markup.includes('data-reaction="' + reaction + '"'));
    assert.ok(markup.includes("pet-character-effect--" + reaction));
  }
});

test("every companion has a face that can blink, smile and open its mouth", () => {
  for (const species of ["pegasus", "phoenix", "nymph-kitten"]) {
    const markup = createPetCharacterMarkup({ species, palette });
    for (const part of [
      "pet-character-rig", "pet-character-body", "pet-character-head", "pet-character-tail",
      "pet-character-eyes-open", "pet-character-eyes-happy", "pet-character-mouth-open",
      "pet-character-mouth-closed", "pet-character-ambient", "pet-character-mote"
    ]) {
      assert.match(markup, new RegExp('class="(?:[^"]* )?' + part + '[ "]'), species + " is missing " + part);
    }
    // The browser QA reads the body's first ellipse to check that palettes repaint the character.
    const body = markup.slice(markup.indexOf('class="pet-character-body"'));
    assert.match(body, /^[^]*?<ellipse [^>]*fill="var\(--pet-primary\)"/);
    assert.ok(body.indexOf("<ellipse") < body.indexOf('class="pet-character-head"'));
  }
});

test("animated parts never carry the SVG transform that positions them", () => {
  // A CSS animation's transform replaces the element's own transform attribute,
  // which once threw the neck pendant into the top-left corner.
  const animated = /class="[^"]*pet-character-(?:rig|body|head|wing|tail|ear|crest|eyes-open|mote|fx|accessory)\b[^"]*"/;
  for (const species of ["pegasus", "phoenix", "nymph-kitten"]) {
    const markup = createPetCharacterMarkup({
      species,
      palette,
      accessories: [{ slot: "head", theme: "golden" }, { slot: "accessory", theme: "rose" }]
    });
    const tags = markup.match(/<[a-z]+ [^>]*>/g);
    const animatedTags = tags.filter((tag) => animated.test(tag));
    assert.ok(animatedTags.length > 10, species + " has animated parts");
    for (const tag of animatedTags) assert.doesNotMatch(tag, / transform="/, tag);
  }
});

test("worn accessories ride inside the moving character, with headwear on the head", () => {
  for (const species of ["pegasus", "phoenix", "nymph-kitten"]) {
    const markup = createPetCharacterMarkup({
      species,
      palette,
      accessories: [{ slot: "head", theme: "golden" }, { slot: "accessory", theme: "rose" }]
    });
    const body = markup.indexOf('class="pet-character-body"');
    const head = markup.indexOf('class="pet-character-head"');
    const effects = markup.indexOf('class="pet-character-effects"');
    const headwear = markup.indexOf('data-pet-accessory="head"');
    const necklace = markup.indexOf('data-pet-accessory="accessory"');
    assert.ok(head < headwear && headwear < effects, species + " headwear sits in the head group");
    assert.ok(body < necklace && necklace < effects, species + " necklace sits in the body group");
  }
});

test("saying hi cycles through friendly greetings", () => {
  const greetings = [0, 1, 2, 3].map((count) => describePetGreeting("Phoenix", count));
  assert.equal(new Set(greetings).size, 4);
  for (const greeting of greetings) assert.match(greeting, /^Phoenix .+!$/);
  assert.equal(describePetGreeting("Phoenix", 4), greetings[0]);
  assert.equal(describePetGreeting("Phoenix", -1), greetings[0]);
  assert.equal(describePetGreeting("Phoenix", Number.NaN), greetings[0]);
});

test("unknown species are rejected and unsafe palette values fall back to defaults", () => {
  assert.throws(() => createPetCharacterMarkup({ species: "<svg onload=alert(1)>" }), /not supported/);
  const markup = createPetCharacterMarkup({
    species: "phoenix",
    palette: { primaryColor: 'red" onload="alert(1)', secondaryColor: "#ABCDEF", accentColor: null },
    reaction: "unexpected-event"
  });
  assert.ok(markup.includes("--pet-primary:#f4a45d"));
  assert.ok(markup.includes("--pet-secondary:#abcdef"));
  assert.ok(markup.includes("--pet-accent:#ffdf8a"));
  assert.ok(markup.includes('data-reaction="idle"'));
  assert.ok(!markup.includes("onload"));
});



test("companion artwork displays equipped headwear and an accessory without trusting item themes", () => {
  const markup = createPetCharacterMarkup({
    species: "pegasus",
    palette,
    accessories: [
      { slot: "head", theme: "silver" },
      { slot: "accessory", theme: "starlight" },
      { slot: "outfit", theme: 'red" onload="alert(1)' }
    ]
  });
  assert.match(markup, /data-pet-accessory="head"/);
  assert.match(markup, /data-pet-accessory="accessory"/);
  assert.match(markup, /fill="#d8cbe5"/);
  assert.match(markup, /fill="#f0c979"/);
  assert.doesNotMatch(markup, /onload|alert\(1\)/);
});

test("changing a saved appearance palette updates the character presentation colors", () => {
  const catalog = createPetCatalog(defaultPetDefinitions);
  const store = createGameStore({
    initialState: {
      ...createInitialGameState(),
      petCollection: createInitialPetCollectionState(catalog)
    },
    actions: createPetActionDefinitions({ petCatalog: catalog })
  });
  const service = createPetCollectionService({ store, petCatalog: catalog });
  const getPegasusPresentation = () => createPetCharacterPresentation(
    service.getSnapshot().pets.find((pet) => pet.id === "pet.pegasus")
  );

  const original = getPegasusPresentation();
  assert.equal(original.paletteId, "moonlit");
  assert.match(original.markup, /--pet-primary:#fffaf3/);

  const update = service.setAppearancePalette("pet.pegasus", "twilight");
  assert.equal(update.changed, true);
  assert.equal(update.pet.appearance.paletteId, "twilight");

  const twilight = getPegasusPresentation();
  assert.equal(twilight.paletteId, "twilight");
  assert.deepEqual(twilight.palette, {
    primaryColor: "#d9d5f2",
    secondaryColor: "#7972b4",
    accentColor: "#f0c979"
  });
  assert.match(twilight.markup, /--pet-primary:#d9d5f2/);
  assert.match(twilight.markup, /--pet-secondary:#7972b4/);
  assert.match(twilight.markup, /--pet-accent:#f0c979/);

  const saved = JSON.parse(JSON.stringify(store.getState()));
  const restoredStore = createGameStore({
    initialState: { ...createInitialGameState(), petCollection: saved.petCollection },
    actions: createPetActionDefinitions({ petCatalog: catalog })
  });
  const restoredService = createPetCollectionService({ store: restoredStore, petCatalog: catalog });
  const restored = createPetCharacterPresentation(
    restoredService.getSnapshot().pets.find((pet) => pet.id === "pet.pegasus")
  );
  assert.equal(restored.paletteId, "twilight");
  assert.match(restored.markup, /--pet-primary:#d9d5f2/);
});
