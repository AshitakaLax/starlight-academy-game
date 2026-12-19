#!/usr/bin/env python3
"""Exercise the built Starlight Academy HTML in offline Chrome/Edge."""

from __future__ import annotations

import json
import os
import re
import tempfile
from pathlib import Path

from playwright.sync_api import Error as PlaywrightError
from playwright.sync_api import sync_playwright

HTML_PATH = Path(os.environ.get("HTML_PATH", "dist/starlight-academy.html")).resolve()
BROWSER_CHANNEL = os.environ.get("BROWSER_CHANNEL", "chromium")
BROWSER_EXECUTABLE = os.environ.get("BROWSER_EXECUTABLE")
REQUIRE_FILE_URL = os.environ.get("REQUIRE_FILE_URL", "0") == "1"
STORAGE_KEY = "starlight-academy.save"

STORAGE_INIT = r"""
(() => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.has(String(key)) ? values.get(String(key)) : null; },
    setItem(key, value) { values.set(String(key), String(value)); },
    removeItem(key) { values.delete(String(key)); },
    clear() { values.clear(); },
    key(index) { return Array.from(values.keys())[index] ?? null; },
    get length() { return values.size; }
  };
  Object.defineProperty(window, "localStorage", {
    configurable: true, enumerable: true, value: storage
  });
  window.__academyQASaveValues = values;
})();
"""


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def click_button(page, label: str, *, index: int = 0) -> None:
    matches = page.locator("button:visible").filter(has_text=label)
    require(matches.count() > index, f'Visible button not found: "{label}"')
    print("  click " + label, flush=True)
    matches.nth(index).click(timeout=5_000)
    page.wait_for_timeout(150)


def install_storage_seed(context, serialized: str) -> None:
    seed = json.dumps(serialized)
    context.add_init_script(
        STORAGE_INIT
        + f"window.__academyQASaveValues.set({json.dumps(STORAGE_KEY)}, {seed});"
    )


def attach_diagnostics(page, browser_errors, console_errors, external_requests) -> None:
    page.on("pageerror", lambda error: browser_errors.append(str(error)))
    page.on("console", lambda message: console_errors.append(message.text)
            if message.type == "error" else None)
    page.on("request", lambda request: external_requests.append(request.url)
            if request.url.startswith(("http://", "https://")) else None)


def main() -> None:
    require(HTML_PATH.is_file(), f"Built HTML does not exist: {HTML_PATH}")
    html = HTML_PATH.read_text(encoding="utf-8")
    require(len(html) > 100_000, "The standalone HTML is unexpectedly small.")
    require("<script src=" not in html.lower(), "The HTML contains an external script reference.")
    require('rel="stylesheet"' not in html.lower(), "The HTML contains an external stylesheet reference.")
    require("Starlight Academy" in html, "The expected academy shell is missing from the build.")

    browser_errors: list[str] = []
    console_errors: list[str] = []
    external_requests: list[str] = []
    file_navigation_succeeded = False

    with sync_playwright() as playwright:
        launch_options = {
            "headless": True,
            "args": [
                "--no-sandbox", "--disable-dev-shm-usage",
                "--disable-background-networking", "--disable-component-update"
            ],
        }
        if BROWSER_EXECUTABLE:
            launch_options["executable_path"] = BROWSER_EXECUTABLE
        elif BROWSER_CHANNEL != "chromium":
            launch_options["channel"] = BROWSER_CHANNEL

        browser = playwright.chromium.launch(**launch_options)
        context = browser.new_context(viewport={"width": 1440, "height": 1000}, offline=True)
        context.add_init_script(STORAGE_INIT)
        page = context.new_page()
        attach_diagnostics(page, browser_errors, console_errors, external_requests)

        # The release target is a double-clickable local HTML file. The model
        # host blocks file navigation, so local runs may use set_content; Windows
        # CI requires the actual file:// path to open successfully.
        try:
            page.goto(HTML_PATH.as_uri(), wait_until="domcontentloaded", timeout=20_000)
            file_navigation_succeeded = True
        except PlaywrightError as error:
            if REQUIRE_FILE_URL:
                raise AssertionError(
                    f"Local file navigation failed in {BROWSER_CHANNEL}: {error}"
                ) from error
            page.close()
            page = context.new_page()
            attach_diagnostics(page, browser_errors, console_errors, external_requests)
            page.set_content(html, wait_until="domcontentloaded", timeout=30_000)

        page.wait_for_timeout(500)
        require(page.title() == "Starlight Academy: Studio of Magic & Motion",
                "Academy document title did not render.")
        root = page.locator("#app")
        require(root.get_attribute("data-planned-chapters") == "10",
                "The browser build did not register ten chapters.")
        require(root.get_attribute("data-planned-quests") == "20",
                "The browser build did not register twenty optional quests.")
        require("Starlight Academy" in page.locator("body").inner_text(),
                "The academy shell did not render.")
        require("Chapters" in page.locator("body").inner_text(),
                "Chapter navigation is missing.")
        hero_companion = page.locator("[data-academy-companion]")
        require(not hero_companion.is_hidden()
                and hero_companion.get_attribute("data-pet-id") == "pet.pegasus"
                and hero_companion.get_attribute("data-palette-id") == "moonlit",
                "The academy hero did not place the saved starter pet beside the student.")
        require(hero_companion.locator('[data-pet-accessory="head"]').count() == 1
                and hero_companion.locator('[data-pet-accessory="accessory"]').count() == 1,
                "Equipped headwear and the accessory were not shown on the hub companion.")

        # Complete Chapter 1 through the real UI. Request a hint and safely skip
        # the remaining learning/challenge/movement activities.
        print("Browser loaded " + page.url, flush=True)
        click_button(page, "Begin adventure")
        require("A letter in the Lantern Tree" in page.locator("body").inner_text(),
                "Chapter 1 opening story did not appear.")
        click_button(page, "Continue the story")
        require("Follow the firefly stepping stones" in page.locator("body").inner_text(),
                "Chapter 1 learning activity did not appear.")
        # Skip counting is played as the firefly hop: the arrow keys and typed digits move the
        # landing spot, and a wrong landing is marked as tried in words as well as on the button.
        require(page.locator('[data-activity-game="hop"]').count() == 1,
                "The skip-counting activity is not the firefly hop game.")
        dial = page.locator(".hop-dial")
        start_value = int(dial.inner_text())
        dial.focus()
        page.keyboard.press("ArrowRight")
        require(int(dial.inner_text()) == start_value + 1,
                "The arrow keys did not move the firefly's landing spot.")
        stones = [int(text) for text in page.locator('.hop-stone[data-stone="lit"]').all_inner_texts()]
        wrong_landing = stones[-1] + (stones[-1] - stones[-2]) + 1
        for digit in str(wrong_landing):
            page.keyboard.press(digit)
        require(int(dial.inner_text()) == wrong_landing, "Typed digits did not set the landing number.")
        click_button(page, "Ask Professor Hoot for a hint")
        hint_text = page.locator("body").inner_text()
        require("Professor Hoot's pattern clues" in hint_text and "Clue 1" in hint_text,
                "The first Professor Hoot hint stage was not presented.")
        # With nothing focused, as after a click beside the game, a number stays with the question
        # rather than reaching the hub's dock shortcuts and leaving the chapter.
        page.evaluate("document.activeElement && document.activeElement.blur()")
        require(page.evaluate("document.activeElement === document.body"),
                "Focus did not leave the game for the page.")
        page.keyboard.press("1")
        page.wait_for_timeout(250)
        require("Follow the firefly stepping stones" in page.locator("body").inner_text(),
                "A number pressed with nothing focused left the chapter.")
        click_button(page, "Hop to " + str(wrong_landing))
        require(page.locator('[data-answer-state="tried"]').count() == 1
                and "Not quite" in page.locator(".chapter-question-feedback").inner_text(),
                "A wrong landing was not marked as tried.")
        require("Pegasus" in page.locator(".chapter-cheer-line").inner_text(),
                "The companion did not cheer beside the question.")
        click_button(page, "Skip this activity")
        require(page.locator('.chapter-question-card[aria-label="The three-lantern relay question"]').count() == 1,
                "The lantern relay did not follow the firefly hop.")
        require(page.locator(".chapter-star-trail").get_attribute("aria-label") == "0 of 3 stars lit",
                "The lantern relay did not show its trail of stars.")
        # A number in front of a math answer reads as part of it, so math answers carry none.
        math_answers = page.locator("[data-chapter-answer]").all_inner_texts()
        require(len(math_answers) > 0 and not any(re.match(r"\s*\d+\.\s", text) for text in math_answers),
                "Math answers were shown with numbers in front of them: " + repr(math_answers))
        answers_before = page.locator("[data-chapter-answer]").all_inner_texts()
        page.evaluate("document.activeElement && document.activeElement.blur()")
        page.keyboard.press("1")
        page.wait_for_timeout(250)
        require(page.locator("[data-chapter-answer]").all_inner_texts() != answers_before,
                "A number pressed with nothing focused did not answer the question.")
        click_button(page, "Skip this activity")
        require("Begin practice" in page.locator("body").inner_text(),
                "Gymnastics activity did not load.")
        click_button(page, "Skip this activity")
        require("The Lantern Tree awakens" in page.locator("body").inner_text(),
                "Chapter 1 closing story did not load.")
        click_button(page, "Continue the story")
        completion_text = page.locator("body").inner_text()
        require("Chapter complete!" in completion_text,
                "Chapter 1 did not complete in the browser.")
        require("40% this run" in completion_text and "0 stars" in completion_text,
                "Skipped activities did not produce the expected non-failing completion.")
        require("40" in completion_text and "Comet Dance Dress" in completion_text,
                "Chapter reward or wardrobe unlock was not reflected in the completion view.")

        # Quest unlocking, companion care, and wardrobe purchase.
        click_button(page, "Quests")
        quests_text = page.locator("body").inner_text()
        require("The Firefly Gap Maze" in quests_text and "The Moonberry Picnic Planner" in quests_text,
                "The first two optional quests are missing from the Quest Board.")
        require("Ready to begin" in quests_text,
                "Chapter 1 side quests did not unlock.")
        require("Complete Chapter 2 to unlock" in quests_text,
                "Chapter 2 quest gating is not shown.")

        click_button(page, "Pets")
        require("Pegasus" in page.locator("body").inner_text(),
                "Starter companion did not render.")
        appearance_select = page.locator(
            'select[data-pet-action="appearance"][data-pet-id="pet.pegasus"]'
        )
        appearance_select.select_option("twilight")
        pegasus_character = page.locator(
            '.pet-character-stage[data-species="pegasus"]'
        )
        require(pegasus_character.get_attribute("data-palette-id") == "twilight",
                "Selecting a new appearance did not update the rendered pet palette.")
        rendered_primary = pegasus_character.locator(
            ".pet-character-body ellipse"
        ).first.evaluate("(element) => getComputedStyle(element).fill")
        require(rendered_primary == "rgb(217, 213, 242)",
                "The Pegasus artwork did not repaint with its Twilight palette.")
        say_hi = page.get_by_role("button", name="Say hi to Pegasus")
        require(say_hi.count() == 1, "The active companion has no Say hi button.")
        say_hi.click(timeout=5_000)
        page.wait_for_timeout(150)
        require("Pegasus" in page.locator("[data-pet-collection-status]").inner_text()
                and pegasus_character.locator(".pet-character-art").get_attribute("data-reaction") == "pat",
                "Saying hi did not greet the companion with its reaction.")
        click_button(page, "Give a treat")
        pet_text = page.locator("body").inner_text()
        require("Treat feeding · 25%" in pet_text
                and "Friendship 5 · Care moments 1" in pet_text,
                "Companion care did not update care and friendship progress, or saying hi changed it.")
        require(page.evaluate("() => document.activeElement?.dataset?.careType") == "feeding",
                "Keyboard focus did not stay on the care button after the collection refreshed.")

        click_button(page, "Wardrobe")
        require("Comet Dance Dress" in page.locator("body").inner_text(),
                "Chapter cosmetic was not unlocked in the wardrobe.")
        click_button(page, "Buy · 20 Star Gems")
        require("Star Gems 20" in page.locator("body").inner_text(),
                "Wardrobe purchase did not debit the catalog price.")
        # Let the autosave debounce finish and require an existing save before
        # testing the explicit replacement-confirmation path.
        page.wait_for_timeout(1_000)
        pre_import_save = page.evaluate(
            "(key) => window.__academyQASaveValues.get(key)", STORAGE_KEY
        )
        require(isinstance(pre_import_save, str) and pre_import_save,
                "The academy did not autosave before the backup import test.")

        # Settings, narration fallback, sound control, and JSON backup export/import.
        click_button(page, "Settings")
        settings_text = page.locator("body").inner_text()
        require("Academy settings" in settings_text and "Progress & backups" in settings_text,
                "Settings or progress backup controls did not render.")
        require("Read-aloud narration" in settings_text
                and "Every instruction is also shown on screen" in settings_text,
                "Narration's visible text fallback is missing.")
        preview_button = page.locator("button:visible").filter(has_text="Hear welcome sample").first
        if preview_button.is_enabled():
            click_button(page, "Hear welcome sample")
        else:
            require("No voice list is available" in settings_text
                    or "Narration is turned off" in settings_text,
                    "Unsupported narration did not retain its visible fallback.")
        click_button(page, "Mute sound")

        with page.expect_download(timeout=15_000) as download_info:
            click_button(page, "Export progress")
        download = download_info.value
        with tempfile.TemporaryDirectory() as temporary_directory:
            export_path = Path(temporary_directory) / "starlight-academy-backup.json"
            download.save_as(str(export_path))
            exported = json.loads(export_path.read_text(encoding="utf-8"))
            require(exported.get("format") == "starlight-academy-save",
                    "Exported backup has the wrong format identifier.")
            require(exported.get("state", {}).get("chapterRuntime", {}).get("chapters", {})
                    .get("chapter-01", {}).get("status") == "completed",
                    "Exported backup did not contain Chapter 1 completion.")
            with page.expect_file_chooser(timeout=10_000) as chooser_info:
                click_button(page, "Choose import file")
            chooser_info.value.set_files(str(export_path))
            page.wait_for_timeout(400)
            require("This backup is valid" in page.locator("body").inner_text(),
                    "Import preview/confirmation did not appear.")
            click_button(page, "Confirm replacing progress")
            require("Import" in page.locator("body").inner_text()
                    or "import" in page.locator("body").inner_text(),
                    "Import did not leave a visible confirmation/status message.")

        page.wait_for_timeout(1_000)
        saved_serialized = page.evaluate(
            "(key) => window.__academyQASaveValues.get(key)", STORAGE_KEY
        )
        require(isinstance(saved_serialized, str) and saved_serialized,
                "Autosave did not write browser save storage.")
        saved_envelope = json.loads(saved_serialized)
        saved_state = saved_envelope.get("state", {})
        require(saved_state.get("chapterRuntime", {}).get("chapters", {})
                .get("chapter-01", {}).get("status") == "completed",
                "Save storage did not preserve chapter completion.")
        saved_pegasus = saved_state.get("petCollection", {}).get("pets", {}).get("pet.pegasus", {})
        require(saved_pegasus.get("careMoments") == 1,
                "Save storage did not preserve pet-care progress.")
        require(saved_pegasus.get("appearance", {}).get("paletteId") == "twilight",
                "Save storage did not preserve the selected pet appearance.")
        require("wardrobe.moonbeam-bow" in saved_state.get("wardrobe", {}).get("inventory", {}),
                "Save storage did not preserve the wardrobe purchase.")

        # Load the captured bytes in a fresh, isolated browser context.
        restored_context = browser.new_context(
            viewport={"width": 1440, "height": 1000}, offline=True
        )
        install_storage_seed(restored_context, saved_serialized)
        restored_page = restored_context.new_page()
        restored_errors: list[str] = []
        restored_page.on("pageerror", lambda error: restored_errors.append(str(error)))
        restored_page.set_content(html, wait_until="domcontentloaded", timeout=30_000)
        restored_page.wait_for_timeout(500)
        require(restored_page.locator("#app").get_attribute("data-planned-chapters") == "10",
                "Restored browser session did not finish initializing.")
        require("Star Gems 20" in restored_page.locator("body").inner_text(),
                "Currency did not survive browser restoration.")
        if restored_page.locator("button:visible").filter(has_text="Done").count():
            click_button(restored_page, "Done")
        click_button(restored_page, "Pets")
        restored_pet_text = restored_page.locator("body").inner_text()
        require("Treat feeding · 25%" in restored_pet_text
                and "Friendship 5 · Care moments 1" in restored_pet_text,
                "Pet care did not survive browser restoration.")
        restored_pegasus = restored_page.locator(
            '.pet-character-stage[data-species="pegasus"]'
        )
        require(restored_pegasus.get_attribute("data-palette-id") == "twilight",
                "The selected pet appearance did not survive browser restoration.")
        restored_primary = restored_pegasus.locator(
            ".pet-character-body ellipse"
        ).first.evaluate("(element) => getComputedStyle(element).fill")
        require(restored_primary == "rgb(217, 213, 242)",
                "The restored Pegasus artwork did not use its selected palette.")
        click_button(restored_page, "Chapters")
        restored_hero_companion = restored_page.locator("[data-academy-companion]")
        require(not restored_hero_companion.is_hidden()
                and restored_hero_companion.get_attribute("data-pet-id") == "pet.pegasus"
                and restored_hero_companion.get_attribute("data-palette-id") == "twilight",
                "The restored academy hero did not use the active pet and saved palette.")
        require(restored_hero_companion.locator('[data-pet-accessory="head"]').count() == 1
                and restored_hero_companion.locator('[data-pet-accessory="accessory"]').count() == 1,
                "The equipped pet adornments did not survive save restoration.")
        click_button(restored_page, "Wardrobe")
        require("Moonbeam Bow" in restored_page.locator("body").inner_text(),
                "Purchased cosmetic did not survive browser restoration.")
        click_button(restored_page, "Quests")
        restored_quest_text = restored_page.locator("body").inner_text()
        require("The Firefly Gap Maze" in restored_quest_text
                and "Ready to begin" in restored_quest_text,
                "Quest unlock state did not survive browser restoration.")

        # Leaving a chapter through the dock must still record a missed answer.
        click_button(restored_page, "Chapters")
        click_button(restored_page, "Replay chapter")
        click_button(restored_page, "Continue the story")
        for _ in range(8):
            if restored_page.locator('[data-answer-state="tried"]').count():
                break
            open_answers = restored_page.locator("[data-chapter-answer]:not([disabled])")
            require(open_answers.count() > 0, "The replayed learning activity offered no answers.")
            open_answers.first.click(timeout=5_000)
            restored_page.wait_for_timeout(150)
        require(restored_page.locator('[data-answer-state="tried"]').count() == 1,
                "The replayed learning activity did not mark a missed answer.")
        click_button(restored_page, "Pets")
        restored_page.wait_for_timeout(1_000)
        dock_exit_save = json.loads(restored_page.evaluate(
            "(key) => window.__academyQASaveValues.get(key)", STORAGE_KEY
        ))
        dock_exit_evidence = dock_exit_save.get("state", {}).get("curriculum", {}).get("evidence", [])
        require(any(record.get("activityId") == "chapter-01.skip-counting"
                    and record.get("correct") is False for record in dock_exit_evidence),
                "Leaving a chapter through the dock lost the missed answer's evidence.")

        # Chapter 2 opens with the fraction ribbon: tapping the part the prompt names and pressing
        # Check solves it, with a burst of sparkles and the companion's cheer.
        click_button(restored_page, "Chapters")
        restored_page.locator('[data-chapter-action="start"][data-chapter-id="chapter-02"]:visible').first.click(timeout=5_000)
        restored_page.wait_for_timeout(150)
        click_button(restored_page, "Continue the story")
        require(restored_page.locator('[data-activity-game="shade"]').count() == 1,
                "The Moonstone Mosaic is not the fraction ribbon game.")
        shade_prompt = re.match(r"Shade (\d+)/(\d+) ",
                                restored_page.locator(".chapter-question-prompt").inner_text())
        require(shade_prompt is not None, "The fraction ribbon did not name a fraction to shade.")
        numerator, denominator = int(shade_prompt.group(1)), int(shade_prompt.group(2))
        restored_page.locator(".shade-ribbon .shade-part").nth(numerator - 1).click(timeout=5_000)
        require(f"{numerator} of {denominator} parts shaded"
                in restored_page.locator(".activity-game-status").inner_text(),
                "Tapping the ribbon did not shade it up to that part.")
        click_button(restored_page, f"Check {numerator}/{denominator}")
        require(restored_page.locator(".chapter-sparkle-burst").count() == 1,
                "A correct answer did not burst into sparkles.")
        require(restored_page.locator('.chapter-question-card[aria-label="The Harmony Lens question"]').count() == 1
                and restored_page.locator(".shade-ribbon.is-reference").count() == 1,
                "The Harmony Lens did not follow with a ribbon to match.")
        require(restored_page.locator(".chapter-star-trail").get_attribute("aria-label") == "0 of 3 stars lit",
                "The Harmony Lens did not show its trail of stars.")

        # Mirror Moves: the Star Coach shows a chain of poses on the beat. Gentle tempo slows the
        # routine and stays chosen until it ends. Copying a round with the pose buttons, and the next
        # with the arrow keys, lights both; Skip to the beat moves on to the rhythm, and the finished
        # routine earns at least its one star for finishing and saves its Mirror Moves score.
        restored_page.locator('[data-dock-id="gymnastics"]').click(timeout=5_000)
        full_tempo = restored_page.locator('[data-tempo="full"]')
        gentle_tempo = restored_page.locator('[data-tempo="gentle"]')
        require(full_tempo.get_attribute("aria-pressed") == "true"
                and gentle_tempo.get_attribute("aria-pressed") == "false"
                and "72 beats a minute" in gentle_tempo.inner_text(),
                "The studio did not offer full tempo first, with a gentle tempo to choose.")
        gentle_tempo.click(timeout=5_000)
        require(gentle_tempo.get_attribute("aria-pressed") == "true"
                and full_tempo.get_attribute("aria-pressed") == "false",
                "Choosing gentle tempo did not mark it as chosen.")
        click_button(restored_page, "Begin practice")
        require(full_tempo.is_disabled() and gentle_tempo.is_disabled(),
                "The tempo could still change in the middle of a routine.")
        move_pad = restored_page.locator("[data-gymnastics-move-pad]")
        studio_status = restored_page.locator("[data-gymnastics-status]")
        require(move_pad.is_visible() and move_pad.locator("[data-move-id]").count() == 4,
                "Mirror Moves did not show its four pose buttons.")
        poses = {"Star jump": ("star", "ArrowUp"), "Arabesque": ("arabesque", "ArrowLeft"),
                 "Split leap": ("leap", "ArrowRight"), "Tuck jump": ("tuck", "ArrowDown")}

        def watch_the_coach() -> list[tuple[str, str]]:
            shown: dict[int, tuple[str, str]] = {}
            for _ in range(400):
                pose = re.search(r"shows pose (\d+) of \d+: (.+)\.$", studio_status.inner_text())
                if pose:
                    shown[int(pose.group(1))] = poses[pose.group(2)]
                if move_pad.get_attribute("data-phase") == "copy":
                    break
                restored_page.wait_for_timeout(40)
            require(move_pad.get_attribute("data-phase") == "copy", "The Star Coach never gave the turn over.")
            require(sorted(shown) == list(range(1, len(shown) + 1)) and len(shown) >= 2,
                    "The status line did not name each pose the coach showed: " + repr(shown))
            return [shown[index] for index in sorted(shown)]

        for move_id, _ in watch_the_coach():
            move_pad.locator(f'[data-move-id="{move_id}"]').click(timeout=5_000)
        require("You copied all" in studio_status.inner_text(),
                "Copying the coach with the pose buttons did not finish the round.")
        for _, key in watch_the_coach():
            restored_page.keyboard.press(key)
        require("You copied all" in studio_status.inner_text(),
                "Copying the coach with the arrow keys did not finish the round.")
        click_button(restored_page, "Skip to the beat")
        require(restored_page.locator("[data-gymnastics-moves]").is_hidden()
                and restored_page.evaluate("document.activeElement?.dataset.gymnasticsAction") == "tap-beat",
                "Skip to the beat did not move on, with the keyboard, to the beat button.")
        restored_page.wait_for_function(
            "() => !document.querySelector('[data-gymnastics-result]').hidden", timeout=30_000
        )
        moves_score = int(restored_page.locator("[data-gymnastics-moves-score]").inner_text().rstrip("%"))
        require(moves_score > 0, "Two copied rounds earned no Mirror Moves score.")
        require(restored_page.locator("[data-gymnastics-stars]").get_attribute("aria-label") == "1 out of 3 stars",
                "A finished routine with no beats caught did not earn its one star for finishing.")
        require(not gentle_tempo.is_disabled() and gentle_tempo.get_attribute("aria-pressed") == "true",
                "The tempo choice did not come back, still on gentle, when the routine ended.")
        restored_page.wait_for_timeout(1_000)
        studio_save = json.loads(restored_page.evaluate(
            "(key) => window.__academyQASaveValues.get(key)", STORAGE_KEY
        )).get("state", {}).get("gymnastics", {}).get("routines", {})
        require(any(record.get("lastRun", {}).get("movesScore") == moves_score
                    and record.get("lastRun", {}).get("starRating") == 1 for record in studio_save.values()),
                "The finished routine did not save its Mirror Moves score and its star.")

        # The Starlight Tumble arcade opens from the Gymnastics Studio, pauses and resumes, and a
        # finished run saves its score and opens the next arena.
        click_button(restored_page, "Play Starlight Tumble")
        tumble_panel = restored_page.locator("[data-tumble-panel]")
        require(tumble_panel.is_visible() and tumble_panel.get_attribute("data-tumble-mode") == "lobby",
                "The Starlight Tumble arcade did not open to its lobby.")
        require(restored_page.locator('[data-tumble-arena="arena.cloud-springs"]').is_disabled(),
                "The second tumble arena was open before the first was finished.")
        click_button(restored_page, "Start Moonlit Floor")
        require(tumble_panel.get_attribute("data-tumble-mode") == "play",
                "Starting a tumble run did not begin play.")
        restored_page.wait_for_function(
            "() => document.querySelector('[data-tumble-panel]').dataset.tumbleStage === 'running'",
            timeout=10_000,
        )
        restored_page.keyboard.press("p")
        require(tumble_panel.get_attribute("data-tumble-paused") == "true", "P did not pause the run.")
        click_button(restored_page, "Resume")
        require(tumble_panel.get_attribute("data-tumble-paused") == "false", "Resume did not restart the run.")
        for _ in range(120):
            if tumble_panel.get_attribute("data-tumble-mode") != "play":
                break
            restored_page.keyboard.down("Space")
            restored_page.wait_for_timeout(420)
            restored_page.keyboard.up("Space")
            restored_page.wait_for_timeout(480)
        restored_page.wait_for_function(
            "() => document.querySelector('[data-tumble-panel]').dataset.tumbleMode === 'results'",
            timeout=20_000,
        )
        tumble_results = restored_page.locator("[data-tumble-results]").inner_text()
        require("Routine complete!" in tumble_results and "New arena open: Cloud Springboards!" in tumble_results,
                "A finished tumble run did not show its results and the newly opened arena.")
        restored_page.wait_for_timeout(1_000)
        tumble_save = json.loads(restored_page.evaluate(
            "(key) => window.__academyQASaveValues.get(key)", STORAGE_KEY
        )).get("state", {}).get("tumbleArcade", {}).get("arenas", {})
        require(tumble_save.get("arena.moonlit-floor", {}).get("runs") == 1
                and tumble_save["arena.moonlit-floor"].get("bestScore", 0) > 0,
                "The finished tumble run was not saved.")
        click_button(restored_page, "Choose an arena")
        require(restored_page.locator('[data-tumble-arena="arena.cloud-springs"]').is_enabled(),
                "Finishing the first tumble arena did not open the second.")
        click_button(restored_page, "Back to the studio")
        require(restored_page.locator("[data-tumble-panel]").is_hidden()
                and restored_page.locator("[data-tumble-teaser]").is_visible(),
                "Leaving the arcade did not return to the Gymnastics Studio.")

        require(not browser_errors, "Uncaught browser errors: " + " | ".join(browser_errors))
        require(not restored_errors, "Uncaught errors after restore: " + " | ".join(restored_errors))
        require(not console_errors, "Browser console errors: " + " | ".join(console_errors[:10]))
        require(not external_requests,
                "Unexpected network requests while offline: " + " | ".join(external_requests))

        print(json.dumps({
            "browser": BROWSER_CHANNEL,
            "file_url_navigation": file_navigation_succeeded,
            "network_offline": True,
            "external_requests": len(external_requests),
            "uncaught_errors": len(browser_errors) + len(restored_errors),
            "console_errors": len(console_errors),
            "chapters_registered": 10,
            "quests_registered": 20,
            "chapter_1_completed": True,
            "hint_stage_rendered": 1,
            "pet_greeting": True,
            "pet_care_restored": True,
            "hero_companion_restored": True,
            "wardrobe_purchase_restored": True,
            "dock_exit_miss_recorded": True,
            "hands_on_games": True,
            "backup_export_import": True,
            "mirror_moves": True,
            "tumble_arcade": True,
        }, indent=2))
        restored_context.close()
        context.close()
        browser.close()


if __name__ == "__main__":
    main()
