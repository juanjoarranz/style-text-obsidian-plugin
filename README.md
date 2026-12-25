# Obsidian Style Text

Apply custom **CSS text styles** and **quick Obsidian callouts** to selected text — from the right-click context menu, the Command Palette, or Hotkeys.

## Why Style Text?

- **Custom CSS Text Styles**: Create unlimited inline styles (text size, colors, highlights) with a live `Aa` preview in Settings.
- **Quick Callouts**: Wrap text in any of the 26 official Obsidian callout types (`info`, `warning`, `tip`, `note`, `danger`, `quote`, etc.) or your own custom callout syntax.
- **Clean Categorized Context Menu**: One compact **Style Text** dropdown in the editor right-click menu separating CSS styles and Callouts (plus a searchable quick picker on mobile).
- **Switch Without Removing First**: Apply a different CSS style or callout directly over an existing one — Style Text automatically replaces the previous style or callout header in place.
- **Remove Style & Remove Callout**: Strip inline CSS tags or unwrap callout blocks back into plain text in one click or hotkey.
- **Drag & Drop Reordering**: Reorder styles and callouts with the `⋮⋮` handle in Settings without breaking your assigned hotkeys.

---

## Quick Start

1. **Select text** in any Obsidian note.
2. **Right-click → Style Text** (or open the Command Palette with `Ctrl/Cmd + P` and search for any style or callout name).
3. **Pick a CSS style or Callout** to apply it immediately.

![Style Text CSS styles and categorized context menu](./assets/style-text-example.jpg)

---

## 1. Text Styles (CSS)

Open **Settings → Style Text → Text Styles** to create, edit, reorder, or remove inline CSS styles.

- Styles containing `background-color` automatically wrap text in `<mark style="...">...</mark>` (with rounded highlight corners).
- All other styles wrap text in `<span style="...">...</span>`.
- Each row shows a **live `Aa` preview** as you type CSS rules, plus a toggle to include or hide it in the right-click menu.

**Common CSS examples:**

| Name | CSS Rules |
| --- | --- |
| Yellow Highlight | `background-color: #fff88f; color: black` |
| Large Orange | `font-size: 20px; color: orange` |
| Super Big | `font-size: 28px;` |
| Subtle Badge | `background-color: #3b82f6; color: white; padding: 1px 6px; border-radius: 4px;` |

---

## 2. Callouts

Open **Settings → Style Text → Callouts** to configure reusable callout presets. Three presets (**Callout Info**, **Callout Warning**, and **Callout Tip**) are included by default.

For each callout preset you can configure:
- **Type**: Pick any of the 26 official Obsidian callout types/aliases from the dropdown (automatically naming the preset `Callout <Type>`, which you can freely rename), or select **Custom...** for theme/snippet callouts.
- **Fold**: **Collapsed (`-`)** *(default)*, **Expanded (`+`)**, or **Default (not foldable)**.
- **Title behavior**:
  - **1st line as title** *(checked by default)*: the first selected line becomes the callout title and the remaining lines form the body.
  - **Fixed title / body mode** *(unchecked)*: all selected lines go into the callout body, with an optional fixed title.
- **Syntax field (`> [!info]-`)**: Updates automatically from your selections and can also be edited directly for custom callouts (e.g. `> [!cards|dataview]-`).

### Callout Examples

![Obsidian Callouts created with Style Text](./assets/callouts-example.jpg)

**Default mode** (*Collapsed `-`* + *1st line as title*):

```markdown
Before:
Key Takeaway
Remember to back up your vault regularly.
Use Obsidian Sync or Git for version history.

After applying "Callout Info":
> [!info]- Key Takeaway
> Remember to back up your vault regularly.
> Use Obsidian Sync or Git for version history.
```

**Body mode with fixed title** (*Expanded `+`*, *1st line as title* unchecked, Title = `Watch out`):

```markdown
Before:
This action overwrites the target file.
Make sure you have a copy before continuing.

After applying "Callout Warning":
> [!warning]+ Watch out
> This action overwrites the target file.
> Make sure you have a copy before continuing.
```

---

## 3. Switching & Removing Styles or Callouts

### Instant Switching (No Need to Remove First)

- **Switching CSS styles**: Select already-styled text (in either Live Preview or Source Mode) and apply another CSS style — the previous `<span>` / `<mark>` is replaced automatically instead of nesting tags.
- **Switching Callouts**: Select an existing callout (or just its header line) and apply another callout preset — **only the callout type and fold state in the header are updated**, keeping your title and body intact:

```markdown
Before:
> [!example]- Further Reading & References
> Explore the official documentation for details.

After applying "Callout Warning":
> [!warning]- Further Reading & References
> Explore the official documentation for details.
```

### Removing Formatting

- **Remove Style**: Strips `<span>` and `<mark>` style wrappers while keeping your text, Markdown formatting, and line breaks intact.
- **Remove Callout**: Removes the `> [!type]` header marker (preserving any title text) and unwraps the `> ` blockquote prefixes:

```markdown
Before:
> [!info]- Key Takeaway
> Remember to back up your vault regularly.

After "Remove Callout":
Key Takeaway
Remember to back up your vault regularly.
```

---

## 4. Context Menu, Command Palette & Hotkeys

### Right-Click Context Menu

Toggle the switch next to any style or callout in Settings to display it inside the **Style Text** dropdown in the editor context menu:

```text
Style Text ▸
 ├── Remove Style
 ├── Green Highlight
 ├── Yellow Highlight
 ├── ...
 ├──────────────
 ├── Remove Callout
 ├── Callout Info
 ├── Callout Warning
 └── Callout Tip
```

On mobile devices, tapping **Style Text** opens a searchable quick picker with the same enabled styles and callouts.

### Command Palette & Hotkeys

Every style, callout, **Remove Style**, and **Remove Callout** is registered as an Obsidian command:

- Open the **Command Palette** (`Ctrl/Cmd + P`) and search `Style Text` (or the name of any style or callout).
- Go to **Settings → Hotkeys**, filter by `Style Text`, and assign keyboard shortcuts to your favorite styles, callouts, **Remove Style**, or **Remove Callout**.

### Organizing Settings

- Use the top tabs (**All** | **Text Styles** | **Callouts** | **Guide**) or collapse sections to navigate quickly even in compact windows.
- Drag the **`⋮⋮`** handle on the left of any row to change the order in Settings and the context menu — **your assigned hotkeys stay linked to each item** even after reordering.

---

## Say Thank You

If you enjoy Style Text, please consider supporting its development by buying me a coffee on [Ko-fi](https://ko-fi.com/F1F6H4TAR).

[<img src="https://cdn.ko-fi.com/cdn/kofi3.png?v=3" alt="Buy Me a Coffee on Ko-fi" width="150px">](https://ko-fi.com/F1F6H4TAR)
