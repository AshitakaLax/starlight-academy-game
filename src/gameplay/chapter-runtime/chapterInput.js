function isTextEntryTarget(target) {
  if (!target) return false;
  const tagName = String(target.tagName ?? "").toLowerCase();
  if (["input", "textarea", "select"].includes(tagName) || target.isContentEditable === true) return true;
  return typeof target.closest === "function"
    && Boolean(target.closest("[contenteditable=''], [contenteditable='true'], [role='textbox']"));
}

/**
 * Whether a key event belongs to the game: it came from inside the game's root, or from the page
 * itself, which is where focus goes after a click on empty space beside the game. A key typed into
 * anything else on a host page is left alone.
 */
function isGameTarget(root, target) {
  if (!root || !target || target === root) return true;
  if (typeof root.contains === "function" && root.contains(target)) return true;
  const page = root.ownerDocument;
  return Boolean(page) && (target === page || target === page.documentElement || target === page.body);
}

/**
 * Chapter-panel shortcuts are scoped to an active question. They never replace
 * native button activation and never intercept text entry or modified key chords.
 * Given the game's root, they also answer keys pressed while nothing in the game has
 * focus, so a click beside the game does not hand 1–4 to the hub's dock shortcuts.
 * `getAnswerChoices(question)` names the answers on screen, which the number keys pick
 * from; a hands-on game shows fewer or none. Without it, the question's choices are used.
 */
export function createChapterInputController({
  getCurrentActivity,
  getCurrentQuestion,
  onAnswer,
  onHint,
  getAnswerChoices = null,
  root = null
} = {}) {
  if (typeof getCurrentActivity !== "function" || typeof getCurrentQuestion !== "function"
      || typeof onAnswer !== "function" || typeof onHint !== "function") {
    throw new TypeError("createChapterInputController requires activity, question, answer, and hint callbacks.");
  }

  function handleKeydown(event) {
    if (!event || event.defaultPrevented || event.repeat || event.isComposing
        || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey
        || isTextEntryTarget(event.target) || !isGameTarget(root, event.target)) {
      return false;
    }

    const activity = getCurrentActivity();
    if (!activity || !["learning", "challenge"].includes(activity.type)) return false;
    const question = getCurrentQuestion();
    if (!question || !Array.isArray(question.choices)) return false;

    if (/^[1-4]$/.test(event.key)) {
      const choices = typeof getAnswerChoices === "function" ? getAnswerChoices(question) : question.choices;
      const choiceIndex = Number(event.key) - 1;
      // A number pressed during a question belongs to it even with no answer behind it, so it
      // never reaches the hub's dock shortcuts and takes the student out of the activity.
      event.preventDefault?.();
      if (!Array.isArray(choices) || choiceIndex >= choices.length) return true;
      onAnswer(choices[choiceIndex]);
      return true;
    }

    if (String(event.key).toLowerCase() === "h") {
      event.preventDefault?.();
      onHint(question);
      return true;
    }
    return false;
  }

  return Object.freeze({ handleKeydown });
}
