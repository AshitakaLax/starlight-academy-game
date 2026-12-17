function deepFreeze(value) {
  if (!value || typeof value !== "object") return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}

/** A simple flowering-plant cycle for elementary and middle-grade investigations. */
export const plantLifecycleStages = deepFreeze([
  {
    id: "seed",
    label: "Seed",
    description: "A seed contains a tiny plant and stored food for its early growth.",
    clue: "A protected seed is ready to begin growing when conditions are suitable."
  },
  {
    id: "germination",
    label: "Germination",
    description: "With suitable water and warmth, the seed begins to grow; a root emerges first.",
    clue: "The seed coat opens and a tiny root begins to grow."
  },
  {
    id: "seedling",
    label: "Seedling",
    description: "A young plant grows roots, a stem, and its first leaves.",
    clue: "A small green plant appears above the soil and begins growing leaves."
  },
  {
    id: "flowering",
    label: "Mature flowering plant",
    description: "The plant grows larger and produces flowers.",
    clue: "The established plant is mature enough to produce flowers."
  },
  {
    id: "fruit-seeds",
    label: "Fruit with new seeds",
    description: "After pollination and fertilization, fruit develops and contains new seeds.",
    clue: "New seeds form as the flowering plant reproduces, starting another cycle."
  }
]);

const MAX_LIFECYCLE_TRANSITION = Object.freeze({
  foundation: 1,
  core: 2,
  stretch: 3
});

export function getPlantLifecycleStages() {
  return plantLifecycleStages;
}

export function getPlantLifecycleTransitions(tier = "core") {
  const maxIndex = MAX_LIFECYCLE_TRANSITION[tier];
  if (!Number.isInteger(maxIndex)) {
    throw new RangeError("Unknown plant-life-cycle difficulty tier: " + tier);
  }
  return plantLifecycleStages.slice(0, maxIndex + 1).map((stage, index) => ({
    currentStages: plantLifecycleStages.slice(0, index + 1),
    nextStage: plantLifecycleStages[index + 1]
  }));
}

/**
 * Resource situations distinguish the three photosynthesis inputs from
 * mineral nutrients that support growth but are not photosynthesis inputs.
 */
export const plantResourceScenarios = deepFreeze([
  {
    id: "dry-soil",
    resource: "Water",
    tier: "foundation",
    title: "The dry seedling",
    scenario: "The soil around a young tomato plant is dry, and its leaves are beginning to droop.",
    explanation: "Water is absorbed by roots and helps move materials through the plant."
  },
  {
    id: "dark-corner",
    resource: "Sunlight",
    tier: "foundation",
    title: "The dark corner",
    scenario: "The plant has moist soil and fresh air, but it is growing in a dark cupboard.",
    explanation: "Light provides the energy that powers photosynthesis."
  },
  {
    id: "stale-greenhouse-air",
    resource: "Carbon dioxide",
    tier: "core",
    title: "The closed greenhouse",
    scenario: "The plant has water and light, but the greenhouse has little fresh air moving around its leaves.",
    explanation: "Carbon dioxide enters leaves from the air and is used during photosynthesis."
  },
  {
    id: "empty-growing-mix",
    resource: "Mineral nutrients",
    tier: "stretch",
    title: "The tired growing mix",
    scenario: "The plant has water, sunlight, and fresh air, but its growing mix has very few minerals left.",
    explanation: "Mineral nutrients from the growing mix support healthy plant growth; they are not the three inputs in the photosynthesis recipe."
  }
]);

const RESOURCE_TIER_ORDER = Object.freeze({
  foundation: 0,
  core: 1,
  stretch: 2
});

export function getPlantResourceScenarios(tier = "core") {
  const level = RESOURCE_TIER_ORDER[tier];
  if (!Number.isInteger(level)) {
    throw new RangeError("Unknown plant-resource difficulty tier: " + tier);
  }
  return plantResourceScenarios.filter((scenario) =>
    RESOURCE_TIER_ORDER[scenario.tier] <= level
  );
}

/**
 * Partly completed photosynthesis recipes for application questions.
 * Foundation uses the inputs a learner can see missing (water and light);
 * Core adds carbon dioxide, which comes invisibly from the air; Stretch adds
 * scenes that mention mineral nutrients or oxygen as distractions. Each tier
 * has several scenes so a quest does not ask the same card twice in a row.
 */
export const plantPhotosynthesisRecipeScenarios = deepFreeze([
  {
    id: "recipe-missing-water",
    tier: "foundation",
    missingInput: "Water",
    availableInputs: ["Sunlight", "Carbon dioxide"],
    title: "The dry-roots recipe card",
    scenario: "The leaves receive sunlight and fresh air, but the growing mix is dry and the roots cannot absorb water."
  },
  {
    id: "recipe-forgotten-watering-can",
    tier: "foundation",
    missingInput: "Water",
    availableInputs: ["Sunlight", "Carbon dioxide"],
    title: "The forgotten watering can",
    scenario: "A sunflower sits by a bright, open window, but nobody has watered its pot for many days."
  },
  {
    id: "recipe-missing-sunlight",
    tier: "foundation",
    missingInput: "Sunlight",
    availableInputs: ["Water", "Carbon dioxide"],
    title: "The dark-greenhouse recipe card",
    scenario: "The plant has water and fresh air, but it is growing in a dark room without light."
  },
  {
    id: "recipe-covered-seedlings",
    tier: "foundation",
    missingInput: "Sunlight",
    availableInputs: ["Water", "Carbon dioxide"],
    title: "The covered seedling tray",
    scenario: "A thick cloth was left over the seedling tray. The soil is moist and air reaches the leaves, but no light gets through."
  },
  {
    id: "recipe-missing-carbon-dioxide",
    tier: "core",
    missingInput: "Carbon dioxide",
    availableInputs: ["Sunlight", "Water"],
    title: "The fresh-air recipe card",
    scenario: "The plant has sunlight and water, but the greenhouse air is not being refreshed around its leaves."
  },
  {
    id: "recipe-shut-vents",
    tier: "core",
    missingInput: "Carbon dioxide",
    availableInputs: ["Sunlight", "Water"],
    title: "The shut-vents recipe card",
    scenario: "Every greenhouse vent has been closed all week. The plants have bright light and damp soil, but very little fresh air reaches their leaves."
  },
  {
    id: "recipe-fertilized-but-thirsty",
    tier: "stretch",
    missingInput: "Water",
    availableInputs: ["Sunlight", "Carbon dioxide"],
    title: "The fertilized fern",
    scenario: "The fern's pot has fresh plant food full of mineral nutrients, and it sits in a sunny, airy room, but its soil has been dry for a week."
  },
  {
    id: "recipe-basement-shelf",
    tier: "stretch",
    missingInput: "Sunlight",
    availableInputs: ["Water", "Carbon dioxide"],
    title: "The basement shelf",
    scenario: "A potted herb has damp soil, fresh air from an open vent, and plenty of mineral nutrients, but it sits on a basement shelf with no lamp or window."
  },
  {
    id: "recipe-oxygen-chamber",
    tier: "stretch",
    missingInput: "Carbon dioxide",
    availableInputs: ["Sunlight", "Water"],
    title: "The science test chamber",
    scenario: "In a test chamber, a plant gets bright light and plenty of water, but the air pumped in is pure oxygen with no carbon dioxide in it."
  }
]);

const PHOTOSYNTHESIS_RECIPE_TIER_ORDER = Object.freeze({
  foundation: 0,
  core: 1,
  stretch: 2
});

export function getPlantPhotosynthesisRecipeScenarios(tier = "core") {
  const level = PHOTOSYNTHESIS_RECIPE_TIER_ORDER[tier];
  if (!Number.isInteger(level)) {
    throw new RangeError("Unknown photosynthesis-recipe difficulty tier: " + tier);
  }
  return plantPhotosynthesisRecipeScenarios.filter((scenario) =>
    PHOTOSYNTHESIS_RECIPE_TIER_ORDER[scenario.tier] <= level
  );
}

export const PHOTOSYNTHESIS_INPUTS_ANSWER = "Sunlight, water, and carbon dioxide";

export const photosynthesisChoiceBank = deepFreeze([
  PHOTOSYNTHESIS_INPUTS_ANSWER,
  "Sunlight, water, and oxygen",
  "Carbon dioxide, oxygen, and mineral nutrients",
  "Water, soil, and oxygen"
]);
