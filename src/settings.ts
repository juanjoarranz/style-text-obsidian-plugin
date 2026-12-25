import { App, PluginSettingTab, setIcon, ToggleComponent } from "obsidian";

import {
	buildCalloutHeader,
	generateUniqueId,
	getCalloutFoldSuffix,
	getCalloutLabelForType,
	parseCalloutHeader,
} from "./formatting.ts";
import type StyleText from "./main.ts";
import {
	CUSTOM_CALLOUT_TYPE,
	STANDARD_CALLOUT_TYPE_SET,
	STANDARD_CALLOUT_TYPES,
} from "./types.ts";
import type { CalloutFold, CalloutStyle, Style } from "./types.ts";

type DragKind = "css" | "callout";
type SettingsTabId = "all" | "css" | "callouts" | "guide";

interface DragState {
	kind: DragKind | null;
	fromIndex: number;
}

function getCalloutAccentColor(calloutType: string, rawSyntax = ""): string {
	let type = (calloutType || "").toLowerCase().trim();
	if (type === CUSTOM_CALLOUT_TYPE && rawSyntax) {
		const match = rawSyntax.match(/\[!([^\]|]+)/i);
		if (match) {
			type = match[1].toLowerCase().trim();
		}
	}
	if (["warning", "caution", "attention", "question", "help", "faq"].includes(type)) {
		return "var(--color-orange, var(--text-warning))";
	}
	if (["danger", "error", "failure", "fail", "missing", "bug"].includes(type)) {
		return "var(--color-red, var(--text-error))";
	}
	if (["tip", "hint", "important", "success", "check", "done"].includes(type)) {
		return "var(--color-green, var(--text-success))";
	}
	if (["quote", "cite", "example"].includes(type)) {
		return "var(--color-purple, var(--interactive-accent))";
	}
	return "var(--color-blue, var(--interactive-accent))";
}

function sanitizePreviewCss(css: string): string {
	return css.replace(/font-size\s*:\s*[^;]+;?/gi, "").trim();
}

export class GeneralSettingsTab extends PluginSettingTab {
	plugin: StyleText;
	private activeTab: SettingsTabId = "all";
	private cssCollapsed = false;
	private calloutsCollapsed = false;
	private dragState: DragState = { kind: null, fromIndex: -1 };
	private saveTimer: number | null = null;

	private tabButtons: Map<SettingsTabId, HTMLButtonElement> = new Map();
	private tabCssCountEl: HTMLElement | null = null;
	private tabCalloutCountEl: HTMLElement | null = null;

	private cssSectionEl: HTMLElement | null = null;
	private calloutSectionEl: HTMLElement | null = null;
	private guideSectionEl: HTMLElement | null = null;

	private cssListEl: HTMLElement | null = null;
	private cssCountEl: HTMLElement | null = null;
	private calloutListEl: HTMLElement | null = null;
	private calloutCountEl: HTMLElement | null = null;

	constructor(app: App, plugin: StyleText) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		// Keep containerEl's native Obsidian scroll flow intact by wrapping content in an inner block container
		containerEl.removeClass("style-text-settings");
		const rootEl = containerEl.createDiv({ cls: "style-text-settings" });

		this.tabButtons.clear();

		this.renderHeader(rootEl);
		this.renderCssSection(rootEl);
		this.renderCalloutsSection(rootEl);
		this.renderFooter(rootEl);

		this.applyTabVisibility();
	}

	hide(): void {
		if (this.saveTimer !== null) {
			window.clearTimeout(this.saveTimer);
			this.saveTimer = null;
			void this.plugin.saveSettings();
		}
	}

	private scheduleSave(afterSave?: () => void): void {
		if (this.saveTimer !== null) {
			window.clearTimeout(this.saveTimer);
		}
		this.saveTimer = window.setTimeout(async () => {
			this.saveTimer = null;
			await this.plugin.saveSettings();
			afterSave?.();
		}, 250);
	}

	private async flushSave(afterSave?: () => void): Promise<void> {
		if (this.saveTimer !== null) {
			window.clearTimeout(this.saveTimer);
			this.saveTimer = null;
		}
		await this.plugin.saveSettings();
		afterSave?.();
	}

	private applyTabVisibility(): void {
		this.cssSectionEl?.toggleClass(
			"style-text-hidden",
			!(this.activeTab === "all" || this.activeTab === "css")
		);
		this.calloutSectionEl?.toggleClass(
			"style-text-hidden",
			!(this.activeTab === "all" || this.activeTab === "callouts")
		);
		this.guideSectionEl?.toggleClass(
			"style-text-hidden",
			!(this.activeTab === "all" || this.activeTab === "guide")
		);

		this.tabButtons.forEach((btn, id) => {
			const isActive = id === this.activeTab;
			btn.toggleClass("is-active", isActive);
			btn.setAttribute("aria-selected", String(isActive));
		});
	}

	private renderHeader(rootEl: HTMLElement): void {
		const header = rootEl.createDiv({ cls: "style-text-header" });
		const titleRow = header.createDiv({ cls: "style-text-title-row" });
		titleRow.createDiv({ text: "Style Text", cls: "style-text-title" });
		titleRow.createSpan({
			text: `v${this.plugin.manifest.version}`,
			cls: "style-text-version-badge",
		});

		const subtitle = header.createEl("p", { cls: "style-text-subtitle" });
		subtitle.appendText("Created by ");
		subtitle.createEl("a", {
			text: "Juanjo Arranz",
			href: "https://github.com/juanjoarranz",
		});
		subtitle.appendText(" · Apply custom CSS styles and quick callouts to selected text.");

		// Segmented tab bar: All (default) | Text Styles | Callouts | Guide
		const tabBarWrap = header.createDiv({ cls: "style-text-tab-bar-wrap" });
		const tabBar = tabBarWrap.createDiv({
			cls: "style-text-tab-bar",
			attr: { role: "tablist", "aria-label": "Style Text sections" },
		});

		const tabs: Array<{ id: SettingsTabId; label: string; countKind?: "css" | "callouts" }> = [
			{ id: "all", label: "All" },
			{ id: "css", label: "Text Styles", countKind: "css" },
			{ id: "callouts", label: "Callouts", countKind: "callouts" },
			{ id: "guide", label: "Guide" },
		];

		for (const tab of tabs) {
			const btn = tabBar.createEl("button", {
				cls: "style-text-tab-btn",
				attr: { type: "button", role: "tab" },
			});
			btn.createSpan({ text: tab.label });

			if (tab.countKind === "css") {
				this.tabCssCountEl = btn.createSpan({
					text: String(this.plugin.settings.styles.length),
					cls: "style-text-tab-count",
				});
			} else if (tab.countKind === "callouts") {
				this.tabCalloutCountEl = btn.createSpan({
					text: String(this.plugin.settings.callouts.length),
					cls: "style-text-tab-count",
				});
			}

			btn.addEventListener("click", () => {
				this.activeTab = tab.id;
				this.applyTabVisibility();
				this.containerEl.scrollTop = 0;
			});

			this.tabButtons.set(tab.id, btn);
		}
	}

	private renderCssSection(rootEl: HTMLElement): void {
		const card = rootEl.createDiv({ cls: "style-text-card" });
		if (this.cssCollapsed) {
			card.addClass("is-collapsed");
		}
		this.cssSectionEl = card;

		const header = card.createDiv({ cls: "style-text-card-header" });
		const headerLeft = header.createDiv({ cls: "style-text-card-header-left" });

		const collapseBtn = headerLeft.createEl("button", {
			cls: "style-text-collapse-btn",
			attr: { type: "button", "aria-label": "Toggle Text Styles section", title: "Collapse / expand section" },
		});
		setIcon(collapseBtn, "chevron-down");
		collapseBtn.addEventListener("click", () => {
			this.cssCollapsed = !this.cssCollapsed;
			card.toggleClass("is-collapsed", this.cssCollapsed);
		});

		const titleBlock = headerLeft.createDiv({ cls: "style-text-card-title-block" });
		const headingRow = titleBlock.createDiv({ cls: "style-text-card-heading-row" });
		const iconEl = headingRow.createSpan({ cls: "style-text-section-icon" });
		setIcon(iconEl, "highlighter");
		headingRow.createDiv({ text: "Text Styles (CSS)", cls: "style-text-card-title" });
		this.cssCountEl = headingRow.createSpan({ cls: "style-text-count-badge" });

		const desc = titleBlock.createEl("p", { cls: "style-text-card-desc" });
		desc.appendText("Inline CSS styles wrapped in ");
		desc.createEl("code", { text: "<span>" });
		desc.appendText(" or ");
		desc.createEl("code", { text: "<mark>" });
		desc.appendText(". Drag the handle to reorder.");

		const addBtn = header.createEl("button", {
			cls: "mod-cta style-text-add-btn",
			attr: { type: "button" },
		});
		const addIcon = addBtn.createSpan({ cls: "style-text-btn-icon" });
		setIcon(addIcon, "plus");
		addBtn.createSpan({ text: "Add Style" });
		addBtn.addEventListener("click", async () => {
			if (this.cssCollapsed) {
				this.cssCollapsed = false;
				card.removeClass("is-collapsed");
			}
			const newId = generateUniqueId(
				"style",
				this.plugin.settings.styles.map((s) => s.id)
			);
			const nextNum = this.plugin.settings.styles.length + 1;
			const newStyle: Style = {
				id: newId,
				name: `New Style ${nextNum}`,
				css: "font-size: 20px; color: orange;",
				contextMenu: false,
			};
			this.plugin.settings.styles.push(newStyle);
			this.plugin.registerStyleCommand(newStyle);
			await this.flushSave();
			this.renderCssList();
		});

		const body = card.createDiv({ cls: "style-text-card-body" });

		// Column header row (desktop)
		const columns = body.createDiv({ cls: "style-text-css-columns" });
		columns.createSpan();
		columns.createSpan({ text: "Preview" });
		columns.createSpan({ text: "Name" });
		columns.createSpan({ text: "CSS Rules" });
		columns.createSpan({ text: "Menu", cls: "style-text-col-center" });
		columns.createSpan();

		this.cssListEl = body.createDiv({ cls: "style-text-list" });
		this.renderCssList();
	}

	private renderCssList(): void {
		if (!this.cssListEl || !this.cssCountEl) return;
		const { styles } = this.plugin.settings;
		const countText = String(styles.length);
		this.cssCountEl.setText(countText);
		this.tabCssCountEl?.setText(countText);
		this.cssListEl.empty();

		if (styles.length === 0) {
			const empty = this.cssListEl.createDiv({ cls: "style-text-empty" });
			empty.appendText("No CSS styles yet. Click ");
			empty.createEl("strong", { text: "Add Style" });
			empty.appendText(" to create one.");
			return;
		}

		styles.forEach((style, index) => {
			const row = this.cssListEl!.createDiv({ cls: "style-text-row style-text-css-row" });

			// Drag handle
			const handle = row.createDiv({
				cls: "style-text-drag-handle",
				attr: { "aria-label": "Drag to reorder", title: "Drag to reorder" },
			});
			setIcon(handle, "grip-vertical");

			// Live preview swatch
			const previewWrap = row.createDiv({
				cls: "style-text-preview-box",
				attr: { title: "Live CSS preview" },
			});
			const previewSpan = previewWrap.createSpan({
				text: "Aa",
				cls: "style-text-preview-swatch",
			});
			const applySwatch = (css: string) => {
				previewSpan.setAttribute("style", sanitizePreviewCss(css));
				previewSpan.toggleClass(
					"is-highlight",
					css.toLowerCase().includes("background-color")
				);
			};
			applySwatch(style.css);

			// Name input
			const nameInput = row.createEl("input", {
				type: "text",
				cls: "style-text-input style-text-name-input",
				attr: { placeholder: "Style name", "aria-label": "Style name" },
			});
			nameInput.value = style.name;
			nameInput.addEventListener("input", () => {
				style.name = nameInput.value;
				this.scheduleSave(() => this.plugin.registerStyleCommand(style));
			});
			nameInput.addEventListener("blur", () => {
				void this.flushSave(() => this.plugin.registerStyleCommand(style));
			});

			// CSS input
			const cssInput = row.createEl("input", {
				type: "text",
				cls: "style-text-input style-text-mono style-text-css-input",
				attr: { placeholder: "font-size: 20px; color: orange;", "aria-label": "CSS rules" },
			});
			cssInput.value = style.css;
			cssInput.addEventListener("input", () => {
				style.css = cssInput.value;
				applySwatch(style.css);
				this.scheduleSave(() => this.plugin.registerStyleCommand(style));
			});
			cssInput.addEventListener("blur", () => {
				void this.flushSave(() => this.plugin.registerStyleCommand(style));
			});

			// Context menu toggle
			const toggleWrap = row.createDiv({ cls: "style-text-toggle-cell" });
			const toggle = new ToggleComponent(toggleWrap);
			toggle
				.setValue(style.contextMenu)
				.setTooltip(style.contextMenu ? "Disable in context menu" : "Enable in context menu")
				.onChange(async (value) => {
					style.contextMenu = value;
					toggle.setTooltip(value ? "Disable in context menu" : "Enable in context menu");
					await this.flushSave();
				});

			// Delete button
			const deleteBtn = row.createEl("button", {
				cls: "style-text-icon-btn style-text-delete-btn",
				attr: { type: "button", "aria-label": "Delete style", title: "Delete style" },
			});
			setIcon(deleteBtn, "trash-2");
			deleteBtn.addEventListener("click", async () => {
				this.plugin.settings.styles.splice(index, 1);
				this.plugin.unregisterPluginCommand(style.id);
				await this.flushSave();
				this.renderCssList();
			});

			this.attachDragHandlers(row, handle, "css", index);
		});
	}

	private renderCalloutsSection(rootEl: HTMLElement): void {
		const card = rootEl.createDiv({ cls: "style-text-card" });
		if (this.calloutsCollapsed) {
			card.addClass("is-collapsed");
		}
		this.calloutSectionEl = card;

		const header = card.createDiv({ cls: "style-text-card-header" });
		const headerLeft = header.createDiv({ cls: "style-text-card-header-left" });

		const collapseBtn = headerLeft.createEl("button", {
			cls: "style-text-collapse-btn",
			attr: { type: "button", "aria-label": "Toggle Callouts section", title: "Collapse / expand section" },
		});
		setIcon(collapseBtn, "chevron-down");
		collapseBtn.addEventListener("click", () => {
			this.calloutsCollapsed = !this.calloutsCollapsed;
			card.toggleClass("is-collapsed", this.calloutsCollapsed);
		});

		const titleBlock = headerLeft.createDiv({ cls: "style-text-card-title-block" });
		const headingRow = titleBlock.createDiv({ cls: "style-text-card-heading-row" });
		const iconEl = headingRow.createSpan({ cls: "style-text-section-icon" });
		setIcon(iconEl, "message-square");
		headingRow.createDiv({ text: "Callouts", cls: "style-text-card-title" });
		this.calloutCountEl = headingRow.createSpan({ cls: "style-text-count-badge" });

		titleBlock.createEl("p", {
			text: "Quick Obsidian callout presets. By default, callouts start collapsed and use the first selected line as title.",
			cls: "style-text-card-desc",
		});

		const addBtn = header.createEl("button", {
			cls: "mod-cta style-text-add-btn",
			attr: { type: "button" },
		});
		const addIcon = addBtn.createSpan({ cls: "style-text-btn-icon" });
		setIcon(addIcon, "plus");
		addBtn.createSpan({ text: "Add Callout" });
		addBtn.addEventListener("click", async () => {
			if (this.calloutsCollapsed) {
				this.calloutsCollapsed = false;
				card.removeClass("is-collapsed");
			}
			const newId = generateUniqueId(
				"callout",
				this.plugin.settings.callouts.map((c) => c.id)
			);
			const newCallout: CalloutStyle = {
				id: newId,
				name: "Callout Note",
				calloutType: "note",
				fold: "collapsed",
				title: "",
				firstLineAsTitle: true,
				customSyntax: "",
				contextMenu: true,
			};
			this.plugin.settings.callouts.push(newCallout);
			this.plugin.registerCalloutCommand(newCallout);
			await this.flushSave();
			this.renderCalloutList();
		});

		const body = card.createDiv({ cls: "style-text-card-body" });
		this.calloutListEl = body.createDiv({ cls: "style-text-list" });
		this.renderCalloutList();
	}

	private renderCalloutList(): void {
		if (!this.calloutListEl || !this.calloutCountEl) return;
		const { callouts } = this.plugin.settings;
		const countText = String(callouts.length);
		this.calloutCountEl.setText(countText);
		this.tabCalloutCountEl?.setText(countText);
		this.calloutListEl.empty();

		if (callouts.length === 0) {
			const empty = this.calloutListEl.createDiv({ cls: "style-text-empty" });
			empty.appendText("No callouts yet. Click ");
			empty.createEl("strong", { text: "Add Callout" });
			empty.appendText(" to create one.");
			return;
		}

		callouts.forEach((callout, index) => {
			const row = this.calloutListEl!.createDiv({ cls: "style-text-row style-text-callout-row" });

			// Drag handle
			const handle = row.createDiv({
				cls: "style-text-drag-handle style-text-callout-handle",
				attr: { "aria-label": "Drag to reorder", title: "Drag to reorder" },
			});
			setIcon(handle, "grip-vertical");

			const content = row.createDiv({ cls: "style-text-callout-content" });

			// Top line: Name, Type select (with dot), Fold select, Toggle, Delete
			const topRow = content.createDiv({ cls: "style-text-callout-top" });

			const nameInput = topRow.createEl("input", {
				type: "text",
				cls: "style-text-input style-text-name-input",
				attr: { placeholder: "Preset name", "aria-label": "Callout preset name" },
			});
			nameInput.value = callout.name;

			// Type select with colored indicator dot
			const typeWrap = topRow.createDiv({ cls: "style-text-type-wrap" });
			const dotEl = typeWrap.createSpan({ cls: "style-text-callout-dot" });
			const typeSelect = typeWrap.createEl("select", {
				cls: "dropdown style-text-select style-text-select-with-dot",
				attr: { "aria-label": "Callout type" },
			});

			for (const opt of STANDARD_CALLOUT_TYPES) {
				const optionEl = typeSelect.createEl("option", {
					value: opt.value,
					text: `${opt.label} (${opt.value})`,
				});
				if (callout.calloutType === opt.value) {
					optionEl.selected = true;
				}
			}
			const customOption = typeSelect.createEl("option", {
				value: CUSTOM_CALLOUT_TYPE,
				text: "Custom...",
			});
			const isStandard = STANDARD_CALLOUT_TYPE_SET.has(callout.calloutType);
			if (!isStandard) {
				customOption.selected = true;
			}

			// Fold select
			const foldSelect = topRow.createEl("select", {
				cls: "dropdown style-text-select",
				attr: { "aria-label": "Fold behavior" },
			});
			const foldOptions: Array<{ value: CalloutFold; label: string }> = [
				{ value: "collapsed", label: "Collapsed (-)" },
				{ value: "expanded", label: "Expanded (+)" },
				{ value: "none", label: "Default (not foldable)" },
			];
			for (const opt of foldOptions) {
				const optionEl = foldSelect.createEl("option", {
					value: opt.value,
					text: opt.label,
				});
				if (callout.fold === opt.value) {
					optionEl.selected = true;
				}
			}

			// Right controls: Context menu toggle + Delete button
			const actionsWrap = topRow.createDiv({ cls: "style-text-callout-actions" });
			const toggle = new ToggleComponent(actionsWrap);
			toggle
				.setValue(callout.contextMenu)
				.setTooltip(callout.contextMenu ? "Disable in context menu" : "Enable in context menu")
				.onChange(async (value) => {
					callout.contextMenu = value;
					toggle.setTooltip(value ? "Disable in context menu" : "Enable in context menu");
					await this.flushSave();
				});

			const deleteBtn = actionsWrap.createEl("button", {
				cls: "style-text-icon-btn style-text-delete-btn",
				attr: { type: "button", "aria-label": "Delete callout", title: "Delete callout" },
			});
			setIcon(deleteBtn, "trash-2");
			deleteBtn.addEventListener("click", async () => {
				this.plugin.settings.callouts.splice(index, 1);
				this.plugin.unregisterPluginCommand(callout.id);
				await this.flushSave();
				this.renderCalloutList();
			});

			// Bottom line (left-aligned): 1st line as title + Title input + Editable syntax box
			const bottomRow = content.createDiv({ cls: "style-text-callout-bottom" });

			const firstLineLabel = bottomRow.createEl("label", { cls: "style-text-checkbox-label" });
			const firstLineCb = firstLineLabel.createEl("input", { type: "checkbox" });
			firstLineCb.checked = callout.firstLineAsTitle;
			firstLineLabel.createSpan({ text: "1st line as title" });

			const titleInput = bottomRow.createEl("input", {
				type: "text",
				cls: "style-text-input style-text-title-input",
				attr: {
					placeholder: callout.firstLineAsTitle ? "Uses 1st selected line" : "Optional fixed title...",
					"aria-label": "Optional fixed title",
				},
			});
			titleInput.value = callout.title;
			titleInput.disabled = callout.firstLineAsTitle;

			const syntaxInput = bottomRow.createEl("input", {
				type: "text",
				cls: "style-text-syntax-input style-text-mono",
				attr: {
					title: "Generated callout header (select Custom... or edit directly for custom callouts)",
					"aria-label": "Callout syntax",
				},
			});

			const syncVisualsFromModel = () => {
				const syntax = buildCalloutHeader(callout);
				syntaxInput.value = syntax;
				const accent = getCalloutAccentColor(callout.calloutType, syntax);
				dotEl.style.backgroundColor = accent;
				syntaxInput.style.borderLeftColor = accent;
			};
			syncVisualsFromModel();

			// Event listeners
			nameInput.addEventListener("input", () => {
				callout.name = nameInput.value;
				this.scheduleSave(() => this.plugin.registerCalloutCommand(callout));
			});
			nameInput.addEventListener("blur", () => {
				void this.flushSave(() => this.plugin.registerCalloutCommand(callout));
			});

			typeSelect.addEventListener("change", async () => {
				const selected = typeSelect.value;
				if (selected === CUSTOM_CALLOUT_TYPE) {
					callout.calloutType = CUSTOM_CALLOUT_TYPE;
					callout.name = "Callout Custom";
					nameInput.value = callout.name;
					if (!callout.customSyntax.trim()) {
						const foldSuffix = getCalloutFoldSuffix(callout.fold);
						callout.customSyntax = `> [!custom]${foldSuffix}`;
					}
					syncVisualsFromModel();
					await this.flushSave(() => this.plugin.registerCalloutCommand(callout));
					syntaxInput.focus();
					const start = syntaxInput.value.indexOf("[!") + 2;
					const end = syntaxInput.value.indexOf("]");
					if (start >= 2 && end > start) {
						syntaxInput.setSelectionRange(start, end);
					}
				} else {
					callout.calloutType = selected;
					callout.customSyntax = "";
					callout.name = `Callout ${getCalloutLabelForType(selected)}`;
					nameInput.value = callout.name;
					syncVisualsFromModel();
					await this.flushSave(() => this.plugin.registerCalloutCommand(callout));
				}
			});

			foldSelect.addEventListener("change", async () => {
				callout.fold = foldSelect.value as CalloutFold;
				if (callout.calloutType === CUSTOM_CALLOUT_TYPE && callout.customSyntax.trim()) {
					const foldSuffix = getCalloutFoldSuffix(callout.fold);
					callout.customSyntax = callout.customSyntax.replace(
						/(\[![^\]]+\])[+-]?/,
						`$1${foldSuffix}`
					);
				}
				syncVisualsFromModel();
				await this.flushSave();
			});

			firstLineCb.addEventListener("change", async () => {
				callout.firstLineAsTitle = firstLineCb.checked;
				titleInput.disabled = callout.firstLineAsTitle;
				titleInput.placeholder = callout.firstLineAsTitle
					? "Uses 1st selected line"
					: "Optional fixed title...";
				syncVisualsFromModel();
				await this.flushSave();
			});

			titleInput.addEventListener("input", () => {
				callout.title = titleInput.value;
				syncVisualsFromModel();
				this.scheduleSave();
			});
			titleInput.addEventListener("blur", () => {
				void this.flushSave();
			});

			syntaxInput.addEventListener("input", () => {
				const raw = syntaxInput.value;
				const parsed = parseCalloutHeader(raw);
				callout.fold = parsed.fold;
				foldSelect.value = parsed.fold;

				if (parsed.isStandard) {
					callout.calloutType = parsed.calloutType;
					callout.customSyntax = "";
					typeSelect.value = parsed.calloutType;
					if (!callout.firstLineAsTitle) {
						callout.title = parsed.title;
						titleInput.value = parsed.title;
					} else if (parsed.title) {
						callout.calloutType = CUSTOM_CALLOUT_TYPE;
						callout.customSyntax = raw;
						typeSelect.value = CUSTOM_CALLOUT_TYPE;
					}
				} else {
					callout.calloutType = CUSTOM_CALLOUT_TYPE;
					callout.customSyntax = raw;
					typeSelect.value = CUSTOM_CALLOUT_TYPE;
				}

				const accent = getCalloutAccentColor(callout.calloutType, raw);
				dotEl.style.backgroundColor = accent;
				syntaxInput.style.borderLeftColor = accent;
				this.scheduleSave();
			});
			syntaxInput.addEventListener("blur", () => {
				void this.flushSave();
			});

			this.attachDragHandlers(row, handle, "callout", index);
		});
	}

	private attachDragHandlers(
		rowEl: HTMLElement,
		handleEl: HTMLElement,
		kind: DragKind,
		index: number
	): void {
		let armedFromHandle = false;

		handleEl.addEventListener("mousedown", () => {
			armedFromHandle = true;
			rowEl.setAttribute("draggable", "true");
		});
		handleEl.addEventListener("mouseup", () => {
			armedFromHandle = false;
			rowEl.setAttribute("draggable", "false");
		});

		rowEl.addEventListener("dragstart", (event: DragEvent) => {
			if (!armedFromHandle) {
				event.preventDefault();
				return;
			}
			this.dragState = { kind, fromIndex: index };
			rowEl.addClass("is-dragging");
			if (event.dataTransfer) {
				event.dataTransfer.effectAllowed = "move";
				event.dataTransfer.setData("text/plain", `${kind}:${index}`);
			}
		});

		rowEl.addEventListener("dragend", () => {
			armedFromHandle = false;
			rowEl.setAttribute("draggable", "false");
			rowEl.removeClass("is-dragging");
			this.clearDropIndicators();
			this.dragState = { kind: null, fromIndex: -1 };
		});

		rowEl.addEventListener("dragover", (event: DragEvent) => {
			if (this.dragState.kind !== kind || this.dragState.fromIndex === index) return;
			event.preventDefault();
			if (event.dataTransfer) {
				event.dataTransfer.dropEffect = "move";
			}
			const rect = rowEl.getBoundingClientRect();
			const midY = rect.top + rect.height / 2;
			rowEl.removeClass("drop-before", "drop-after");
			if (event.clientY < midY) {
				rowEl.addClass("drop-before");
			} else {
				rowEl.addClass("drop-after");
			}
		});

		rowEl.addEventListener("dragleave", () => {
			rowEl.removeClass("drop-before", "drop-after");
		});

		rowEl.addEventListener("drop", async (event: DragEvent) => {
			if (this.dragState.kind !== kind) return;
			event.preventDefault();
			const rect = rowEl.getBoundingClientRect();
			const insertAfter = event.clientY >= rect.top + rect.height / 2;
			this.clearDropIndicators();

			const from = this.dragState.fromIndex;
			let to = insertAfter ? index + 1 : index;
			if (from < to) to--;
			if (from === to || from < 0) return;

			if (kind === "css") {
				const [moved] = this.plugin.settings.styles.splice(from, 1);
				this.plugin.settings.styles.splice(to, 0, moved);
				await this.flushSave();
				this.renderCssList();
			} else {
				const [moved] = this.plugin.settings.callouts.splice(from, 1);
				this.plugin.settings.callouts.splice(to, 0, moved);
				await this.flushSave();
				this.renderCalloutList();
			}
		});
	}

	private clearDropIndicators(): void {
		this.containerEl.querySelectorAll(".drop-before, .drop-after").forEach((el) => {
			el.removeClass("drop-before", "drop-after");
		});
	}

	private renderFooter(rootEl: HTMLElement): void {
		const footer = rootEl.createDiv({ cls: "style-text-footer-grid" });
		this.guideSectionEl = footer;

		// Quick Guide card
		const guideCard = footer.createDiv({ cls: "style-text-card style-text-footer-card style-text-guide-card" });
		guideCard.createDiv({ text: "Quick Guide", cls: "style-text-footer-title" });

		const guideColumns = guideCard.createDiv({ cls: "style-text-guide-columns" });

		const col1 = guideColumns.createDiv({ cls: "style-text-guide-col" });
		col1.createDiv({ text: "Apply & Remove", cls: "style-text-guide-heading" });
		const ul1 = col1.createEl("ul", { cls: "style-text-guide-list" });
		const li1 = ul1.createEl("li");
		li1.appendText("Select text and right-click → ");
		li1.createEl("strong", { text: "Style Text" });
		li1.appendText(".");
		const li2 = ul1.createEl("li");
		li2.appendText("Or open Command Palette (");
		li2.createEl("code", { text: "Ctrl/Cmd+P" });
		li2.appendText(") and search the style or callout name.");
		const li3 = ul1.createEl("li");
		li3.appendText("Select already-styled text or an existing callout and pick another preset to ");
		li3.createEl("strong", { text: "switch directly" });
		li3.appendText(" without removing it first.");
		const li4 = ul1.createEl("li");
		li4.appendText("Use ");
		li4.createEl("strong", { text: "Remove Style" });
		li4.appendText(" or ");
		li4.createEl("strong", { text: "Remove Callout" });
		li4.appendText(" to revert formatting.");

		const col2 = guideColumns.createDiv({ cls: "style-text-guide-col" });
		col2.createDiv({ text: "Hotkeys & Ordering", cls: "style-text-guide-heading" });
		const ul2 = col2.createEl("ul", { cls: "style-text-guide-list" });
		ul2.createEl("li", {
			text: "Every style and callout is registered as a command you can bind to an Obsidian Hotkey.",
		});
		ul2.createEl("li", {
			text: "Drag the handle on the left of any row to reorder items in Settings and the context menu without breaking your hotkeys.",
		});

		// Support card
		const supportCard = footer.createDiv({ cls: "style-text-card style-text-footer-card style-text-support-card" });
		const supportTop = supportCard.createDiv();
		supportTop.createDiv({ text: "Support Development", cls: "style-text-footer-title" });
		supportTop.createEl("p", {
			text: "If you enjoy Style Text, consider supporting its maintenance with a coffee.",
			cls: "style-text-card-desc",
		});

		const kofiLink = supportCard.createEl("a", {
			cls: "style-text-kofi-btn",
			href: "https://ko-fi.com/F1F6H4TAR",
		});
		const coffeeIcon = kofiLink.createSpan({ cls: "style-text-btn-icon" });
		setIcon(coffeeIcon, "coffee");
		kofiLink.createSpan({ text: "Buy me a coffee on Ko-fi" });
	}
}
