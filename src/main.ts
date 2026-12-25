import {
	App,
	Editor,
	FuzzySuggestModal,
	MarkdownView,
	Menu,
	MenuItem,
	Plugin,
} from "obsidian";

import {
	applyCalloutToText,
	applyCssStyleToText,
	findWrappingStyleTagOffsets,
	isCalloutHeaderLine,
	migrateSettings,
	removeCalloutFromText,
	removeStyleFromText,
} from "./formatting.ts";
import { GeneralSettingsTab } from "./settings.ts";
import type { CalloutStyle, Style, StyleTextSettings } from "./types.ts";

type SubmenuCapableMenuItem = MenuItem & {
	setSubmenu?: () => Menu;
};

type QuickPickerEntry =
	| { kind: "remove-style"; label: string }
	| { kind: "remove-callout"; label: string }
	| { kind: "css"; label: string; style: Style }
	| { kind: "callout"; label: string; callout: CalloutStyle };

class StyleTextQuickPickerModal extends FuzzySuggestModal<QuickPickerEntry> {
	private plugin: StyleText;
	private editor: Editor;

	constructor(app: App, plugin: StyleText, editor: Editor) {
		super(app);
		this.plugin = plugin;
		this.editor = editor;
		this.setPlaceholder("Choose a CSS style, callout, or remove action...");
	}

	getItems(): QuickPickerEntry[] {
		const items: QuickPickerEntry[] = [
			{ kind: "remove-style", label: "Remove Style" },
		];

		for (const style of this.plugin.settings.styles) {
			if (style.contextMenu) {
				items.push({ kind: "css", label: `Style: ${style.name}`, style });
			}
		}

		items.push({ kind: "remove-callout", label: "Remove Callout" });

		for (const callout of this.plugin.settings.callouts) {
			if (callout.contextMenu) {
				items.push({ kind: "callout", label: `Callout: ${callout.name}`, callout });
			}
		}

		return items;
	}

	getItemText(item: QuickPickerEntry): string {
		return item.label;
	}

	onChooseItem(item: QuickPickerEntry): void {
		switch (item.kind) {
			case "remove-style":
				this.plugin.applyRemoveStyle(this.editor);
				break;
			case "remove-callout":
				this.plugin.applyRemoveCallout(this.editor);
				break;
			case "css":
				this.plugin.applyCssStyle(this.editor, item.style);
				break;
			case "callout":
				this.plugin.applyCallout(this.editor, item.callout);
				break;
		}
	}
}

export default class StyleText extends Plugin {
	settings: StyleTextSettings;
	private registeredCommandIds = new Set<string>();

	async onload(): Promise<void> {
		await this.loadSettings();

		this.addCommand({
			id: "remove-style",
			name: "Remove Style",
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				this.applyRemoveStyle(editor);
			},
		});

		this.addCommand({
			id: "remove-callout",
			name: "Remove Callout",
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				this.applyRemoveCallout(editor);
			},
		});

		this.syncDynamicCommands();

		this.registerEvent(
			this.app.workspace.on("editor-menu", this.handleEditorMenu)
		);

		document.body.classList.add("style-text");
		this.addSettingTab(new GeneralSettingsTab(this.app, this));
	}

	onunload(): void {
		document.body.classList.remove("style-text");
	}

	async loadSettings(): Promise<void> {
		const rawData = await this.loadData();
		const { settings, migrated } = migrateSettings(rawData);
		this.settings = settings;
		if (migrated) {
			await this.saveSettings();
		}
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	private expandSelectionAcrossWrappingStyleTags(editor: Editor): {
		from: { line: number; ch: number };
		to: { line: number; ch: number };
		text: string;
	} {
		const from = editor.getCursor("from");
		const to = editor.getCursor("to");
		const beforeText = editor.getLine(from.line).slice(0, from.ch);
		const afterText = editor.getLine(to.line).slice(to.ch);
		const offsets = findWrappingStyleTagOffsets(beforeText, afterText);

		if (!offsets) {
			return { from, to, text: editor.getSelection() };
		}

		const expandedFrom = { line: from.line, ch: from.ch - offsets.beforeChars };
		const expandedTo = { line: to.line, ch: to.ch + offsets.afterChars };
		return {
			from: expandedFrom,
			to: expandedTo,
			text: editor.getRange(expandedFrom, expandedTo),
		};
	}

	applyCssStyle(editor: Editor, style: Style): void {
		const { from, to, text } = this.expandSelectionAcrossWrappingStyleTags(editor);
		editor.replaceRange(applyCssStyleToText(text, style), from, to);
	}

	applyCallout(editor: Editor, callout: CalloutStyle): void {
		const from = editor.getCursor("from");
		const to = editor.getCursor("to");
		let selection = editor.getSelection();

		// If the user started selecting inside an existing callout header (e.g. right after `> `),
		// include the start of that header line so the callout header is replaced cleanly.
		if (selection && !isCalloutHeaderLine(selection.split(/\r?\n/)[0])) {
			const firstLineText = editor.getLine(from.line);
			const markerIndex = firstLineText.indexOf("[!");
			if (isCalloutHeaderLine(firstLineText) && markerIndex !== -1 && from.ch <= markerIndex) {
				const expandedFrom = { line: from.line, ch: 0 };
				selection = editor.getRange(expandedFrom, to);
				editor.replaceRange(applyCalloutToText(selection, callout), expandedFrom, to);
				return;
			}
		}

		editor.replaceSelection(applyCalloutToText(selection, callout));
	}

	applyRemoveStyle(editor: Editor): void {
		const { from, to, text } = this.expandSelectionAcrossWrappingStyleTags(editor);
		editor.replaceRange(removeStyleFromText(text), from, to);
	}

	applyRemoveCallout(editor: Editor): void {
		const from = editor.getCursor("from");
		const to = editor.getCursor("to");
		let selection = editor.getSelection();

		if (selection && !isCalloutHeaderLine(selection.split(/\r?\n/)[0])) {
			const firstLineText = editor.getLine(from.line);
			const markerIndex = firstLineText.indexOf("[!");
			if (isCalloutHeaderLine(firstLineText) && markerIndex !== -1 && from.ch <= markerIndex) {
				const expandedFrom = { line: from.line, ch: 0 };
				selection = editor.getRange(expandedFrom, to);
				editor.replaceRange(removeCalloutFromText(selection), expandedFrom, to);
				return;
			}
		}

		editor.replaceSelection(removeCalloutFromText(selection));
	}

	unregisterPluginCommand(commandId: string): void {
		if (typeof this.removeCommand === "function") {
			this.removeCommand(commandId);
		}
		this.registeredCommandIds.delete(commandId);
	}

	registerStyleCommand(style: Style): void {
		if (this.registeredCommandIds.has(style.id)) {
			this.unregisterPluginCommand(style.id);
		}
		const styleId = style.id;
		this.addCommand({
			id: styleId,
			name: style.name || "Untitled Style",
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				const latest = this.settings.styles.find((s) => s.id === styleId);
				if (latest) {
					this.applyCssStyle(editor, latest);
				}
			},
		});
		this.registeredCommandIds.add(styleId);
	}

	registerCalloutCommand(callout: CalloutStyle): void {
		if (this.registeredCommandIds.has(callout.id)) {
			this.unregisterPluginCommand(callout.id);
		}
		const calloutId = callout.id;
		this.addCommand({
			id: calloutId,
			name: callout.name || "Untitled Callout",
			editorCallback: (editor: Editor, _view: MarkdownView) => {
				const latest = this.settings.callouts.find((c) => c.id === calloutId);
				if (latest) {
					this.applyCallout(editor, latest);
				}
			},
		});
		this.registeredCommandIds.add(calloutId);
	}

	syncDynamicCommands(): void {
		const activeIds = new Set<string>([
			...this.settings.styles.map((s) => s.id),
			...this.settings.callouts.map((c) => c.id),
		]);

		for (const existingId of Array.from(this.registeredCommandIds)) {
			if (!activeIds.has(existingId)) {
				this.unregisterPluginCommand(existingId);
			}
		}

		for (const style of this.settings.styles) {
			this.registerStyleCommand(style);
		}

		for (const callout of this.settings.callouts) {
			this.registerCalloutCommand(callout);
		}
	}

	private populateStyleTextMenu(submenu: Menu, editor: Editor): void {
		submenu.addItem((item) =>
			item
				.setTitle("Remove Style")
				.setIcon("eraser")
				.onClick(() => {
					this.applyRemoveStyle(editor);
				})
		);

		for (const style of this.settings.styles) {
			if (!style.contextMenu) continue;
			submenu.addItem((item) =>
				item
					.setTitle(style.name || "Untitled Style")
					.setIcon("highlighter")
					.onClick(() => {
						this.applyCssStyle(editor, style);
					})
			);
		}

		submenu.addSeparator();

		submenu.addItem((item) =>
			item
				.setTitle("Remove Callout")
				.setIcon("eraser")
				.onClick(() => {
					this.applyRemoveCallout(editor);
				})
		);

		for (const callout of this.settings.callouts) {
			if (!callout.contextMenu) continue;
			submenu.addItem((item) =>
				item
					.setTitle(callout.name || "Untitled Callout")
					.setIcon("message-square")
					.onClick(() => {
						this.applyCallout(editor, callout);
					})
			);
		}
	}

	private handleEditorMenu = (menu: Menu, editor: Editor): void => {
		menu.addItem((item) => {
			item.setTitle("Style Text").setIcon("highlighter");
			const submenuCapable = item as SubmenuCapableMenuItem;
			if (typeof submenuCapable.setSubmenu === "function") {
				const submenu = submenuCapable.setSubmenu();
				this.populateStyleTextMenu(submenu, editor);
			} else {
				item.onClick(() => {
					new StyleTextQuickPickerModal(this.app, this, editor).open();
				});
			}
		});
	};
}
