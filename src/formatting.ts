import {
	CUSTOM_CALLOUT_TYPE,
	DEFAULT_SETTINGS,
	STANDARD_CALLOUT_TYPE_SET,
	STANDARD_CALLOUT_TYPES,
} from "./types.ts";
import type {
	CalloutFold,
	CalloutStyle,
	Style,
	StyleTextSettings,
} from "./types.ts";

export function cloneDefaultSettings(): StyleTextSettings {
	return {
		styles: DEFAULT_SETTINGS.styles.map((s) => ({ ...s })),
		callouts: DEFAULT_SETTINGS.callouts.map((c) => ({ ...c })),
	};
}

export function generateUniqueId(prefix: "style" | "callout", existingIds: Iterable<string>): string {
	const used = new Set(existingIds);
	let counter = 1;
	while (used.has(`${prefix}${counter}`)) {
		counter++;
	}
	return `${prefix}${counter}`;
}

export function getCalloutFoldSuffix(fold: CalloutFold): string {
	if (fold === "collapsed") return "-";
	if (fold === "expanded") return "+";
	return "";
}

export function getCalloutLabelForType(calloutType: string): string {
	if (calloutType === CUSTOM_CALLOUT_TYPE) return "Custom";
	const found = STANDARD_CALLOUT_TYPES.find((t) => t.value === calloutType);
	return found ? found.label : calloutType;
}

export function buildCalloutMarker(
	callout: Pick<CalloutStyle, "calloutType" | "fold" | "customSyntax">
): string {
	if (callout.calloutType === CUSTOM_CALLOUT_TYPE && callout.customSyntax.trim()) {
		const trimmed = callout.customSyntax.trim();
		return trimmed.startsWith(">") ? trimmed : `> ${trimmed}`;
	}

	const type =
		callout.calloutType === CUSTOM_CALLOUT_TYPE
			? "custom"
			: callout.calloutType.trim() || "info";
	const foldSuffix = getCalloutFoldSuffix(callout.fold);
	return `> [!${type}]${foldSuffix}`;
}

export function buildCalloutHeader(callout: Pick<CalloutStyle, "calloutType" | "fold" | "title" | "firstLineAsTitle" | "customSyntax">): string {
	const marker = buildCalloutMarker(callout);
	if (callout.calloutType === CUSTOM_CALLOUT_TYPE && callout.customSyntax.trim()) {
		return marker;
	}
	const titlePart = !callout.firstLineAsTitle && callout.title.trim()
		? ` ${callout.title.trim()}`
		: "";
	return `${marker}${titlePart}`;
}

export interface ParsedCalloutHeader {
	calloutType: string;
	fold: CalloutFold;
	title: string;
	isStandard: boolean;
	customSyntax: string;
}

const CALLOUT_HEADER_REGEX = /^\s*>\s*\[!([^\]]+)\]([+-])?(?:[ \t]+(.*))?$/;

export function parseCalloutHeader(raw: string): ParsedCalloutHeader {
	const match = raw.match(CALLOUT_HEADER_REGEX);
	if (!match) {
		return {
			calloutType: CUSTOM_CALLOUT_TYPE,
			fold: "none",
			title: "",
			isStandard: false,
			customSyntax: raw.trim(),
		};
	}

	const rawType = match[1].trim();
	const normalizedType = rawType.toLowerCase();
	const fold: CalloutFold =
		match[2] === "-" ? "collapsed" : match[2] === "+" ? "expanded" : "none";
	const title = (match[3] ?? "").trim();
	const isStandard = STANDARD_CALLOUT_TYPE_SET.has(normalizedType);

	return {
		calloutType: isStandard ? normalizedType : CUSTOM_CALLOUT_TYPE,
		fold,
		title,
		isStandard,
		customSyntax: isStandard ? "" : raw.trim(),
	};
}

export function applyCssStyleToText(selection: string, style: Pick<Style, "css">): string {
	const isHighlight = style.css.toLowerCase().includes("background-color");
	const tag = isHighlight ? "mark" : "span";
	const cleanSelection = removeStyleFromText(selection);
	return `<${tag} style="${style.css}">${cleanSelection}</${tag}>`;
}

export interface WrappingTagOffsets {
	beforeChars: number;
	afterChars: number;
}

/**
 * Checks if the text immediately surrounding a selection consists of one or more
 * matching `<span>` or `<mark>` wrappers (common in Obsidian Live Preview when
 * selecting the visible text inside a styled span/mark).
 */
export function findWrappingStyleTagOffsets(
	beforeText: string,
	afterText: string
): WrappingTagOffsets | null {
	let beforeRemaining = beforeText;
	let afterRemaining = afterText;
	let totalBefore = 0;
	let totalAfter = 0;

	while (true) {
		const openMatch = beforeRemaining.match(/<(span|mark)(?:\s+[^>]*)?>$/i);
		if (!openMatch) break;

		const tagName = openMatch[1].toLowerCase();
		const closeRegex = new RegExp(`^<\\/${tagName}\\s*>`, "i");
		const closeMatch = afterRemaining.match(closeRegex);
		if (!closeMatch) break;

		totalBefore += openMatch[0].length;
		totalAfter += closeMatch[0].length;
		beforeRemaining = beforeRemaining.slice(0, beforeRemaining.length - openMatch[0].length);
		afterRemaining = afterRemaining.slice(closeMatch[0].length);
	}

	if (totalBefore === 0 && totalAfter === 0) {
		return null;
	}
	return { beforeChars: totalBefore, afterChars: totalAfter };
}

export function isCalloutHeaderLine(line: string): boolean {
	return CALLOUT_HEADER_REGEX.test(line);
}

export function applyCalloutToText(selection: string, callout: CalloutStyle): string {
	const normalized = selection.replace(/\r\n/g, "\n");
	const lines = normalized.split("\n");

	// If the selection already starts with a callout header, replace only the callout header/type in place
	const existingHeaderMatch = normalized ? lines[0].match(CALLOUT_HEADER_REGEX) : null;
	if (existingHeaderMatch) {
		const existingTitle = (existingHeaderMatch[3] ?? "").trim();
		const marker = buildCalloutMarker(callout);
		const finalTitle = existingTitle || (!callout.firstLineAsTitle ? callout.title.trim() : "");
		const newHeaderLine = finalTitle ? `${marker} ${finalTitle}` : marker;
		const bodyLines = lines.slice(1);
		return bodyLines.length > 0
			? `${newHeaderLine}\n${bodyLines.join("\n")}`
			: newHeaderLine;
	}

	const header = buildCalloutHeader(callout);

	if (callout.firstLineAsTitle) {
		if (!normalized) {
			const fallbackTitle = callout.title.trim();
			return fallbackTitle ? `${header} ${fallbackTitle}\n> ` : `${header} `;
		}
		const firstLine = lines[0];
		const bodyLines = lines.slice(1);
		if (bodyLines.length === 0) {
			return `${header} ${firstLine}`;
		}
		return `${header} ${firstLine}\n${bodyLines.map((line) => `> ${line}`).join("\n")}`;
	}

	// Body-only mode: entire selection goes inside the callout body
	if (!normalized) {
		return `${header}\n> `;
	}
	const bodyLines = lines.map((line) => `> ${line}`).join("\n");
	return `${header}\n${bodyLines}`;
}

/**
 * Strips inline Style Text HTML wrappers (`<span>` and `<mark>`, including nested tags)
 * while preserving line breaks, Markdown formatting, and unrelated angle brackets.
 */
export function removeStyleFromText(selection: string): string {
	if (!selection) return "";
	let result = selection;
	let previous = "";

	// Strip matching or stray <span> / <mark> tags cleanly without destroying Markdown or `<` expressions
	const styleTagRegex = /<\/?(?:span|mark)(?:\s+[^>]*)?>/gi;
	while (result !== previous) {
		previous = result;
		result = result.replace(styleTagRegex, "");
	}
	return result;
}

/**
 * Removes Obsidian callout / blockquote syntax from a selection.
 * - If the first line is a callout header (`> [!type]- Title`), strips the marker and keeps `Title` if present.
 * - Strips one leading blockquote prefix (`> ` or `>`) from remaining lines.
 */
export function removeCalloutFromText(selection: string): string {
	if (!selection) return "";
	const normalized = selection.replace(/\r\n/g, "\n");
	const lines = normalized.split("\n");
	const output: string[] = [];

	let startIndex = 0;
	const firstHeaderMatch = lines[0].match(CALLOUT_HEADER_REGEX);
	if (firstHeaderMatch) {
		const inlineTitle = (firstHeaderMatch[3] ?? "").trim();
		if (inlineTitle) {
			output.push(inlineTitle);
		}
		startIndex = 1;
	}

	for (let i = startIndex; i < lines.length; i++) {
		output.push(lines[i].replace(/^\s*>[ \t]?/, ""));
	}

	return output.join("\n");
}

function isLegacyCalloutCss(css: string): boolean {
	return css.trim().startsWith(">");
}

export interface MigrationResult {
	settings: StyleTextSettings;
	migrated: boolean;
}

export function migrateSettings(rawData: unknown): MigrationResult {
	if (!rawData || typeof rawData !== "object") {
		return { settings: cloneDefaultSettings(), migrated: false };
	}

	const data = rawData as Partial<StyleTextSettings> & {
		styles?: Array<Partial<Style>>;
		callouts?: Array<Partial<CalloutStyle>>;
	};

	let migrated = false;
	const styles: Style[] = [];
	const migratedLegacyCallouts: CalloutStyle[] = [];
	const usedStyleIds = new Set<string>();
	const usedCalloutIds = new Set<string>();

	const rawStyles = Array.isArray(data.styles) ? data.styles : cloneDefaultSettings().styles;

	rawStyles.forEach((raw, idx) => {
		const name = typeof raw.name === "string" ? raw.name : `Style ${idx + 1}`;
		const css = typeof raw.css === "string" ? raw.css : "";
		const contextMenu = Boolean(raw.contextMenu);

		if (isLegacyCalloutCss(css)) {
			// Legacy callout stored inside `styles` (e.g. `> [!info]-`)
			migrated = true;
			const parsed = parseCalloutHeader(css);
			const id = generateUniqueId("callout", usedCalloutIds);
			usedCalloutIds.add(id);
			migratedLegacyCallouts.push({
				id,
				name,
				calloutType: parsed.calloutType,
				fold: parsed.fold,
				title: parsed.title,
				firstLineAsTitle: true,
				customSyntax: parsed.customSyntax,
				contextMenu,
			});
			return;
		}

		// Preserve positional ID (`style1`, `style2`, ...) for existing styles without an `id` so hotkeys stay intact
		let id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `style${idx + 1}`;
		if (usedStyleIds.has(id)) {
			id = generateUniqueId("style", usedStyleIds);
			migrated = true;
		} else if (!raw.id) {
			migrated = true;
		}
		usedStyleIds.add(id);

		styles.push({
			id,
			name,
			css,
			contextMenu,
		});
	});

	let callouts: CalloutStyle[] = [];

	if (Array.isArray(data.callouts)) {
		// Existing v1+ callouts array
		data.callouts.forEach((raw, idx) => {
			let id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : generateUniqueId("callout", usedCalloutIds);
			if (usedCalloutIds.has(id)) {
				id = generateUniqueId("callout", usedCalloutIds);
				migrated = true;
			} else if (!raw.id) {
				migrated = true;
			}
			usedCalloutIds.add(id);

			const rawType = typeof raw.calloutType === "string" && raw.calloutType.trim()
				? raw.calloutType.trim()
				: "info";
			const fold: CalloutFold =
				raw.fold === "none" || raw.fold === "expanded" || raw.fold === "collapsed"
					? raw.fold
					: "collapsed";

			callouts.push({
				id,
				name: typeof raw.name === "string" ? raw.name : `Callout ${idx + 1}`,
				calloutType: rawType,
				fold,
				title: typeof raw.title === "string" ? raw.title : "",
				firstLineAsTitle: typeof raw.firstLineAsTitle === "boolean" ? raw.firstLineAsTitle : true,
				customSyntax: typeof raw.customSyntax === "string" ? raw.customSyntax : "",
				contextMenu: typeof raw.contextMenu === "boolean" ? raw.contextMenu : true,
			});
		});

		if (migratedLegacyCallouts.length > 0) {
			callouts = [...callouts, ...migratedLegacyCallouts];
		}
	} else {
		// Upgrading from v0.1.0 (no `callouts` property yet): start with migrated legacy callouts + remaining default callouts
		migrated = true;
		const existingTypes = new Set(migratedLegacyCallouts.map((c) => c.calloutType));
		callouts = [...migratedLegacyCallouts];

		for (const def of DEFAULT_SETTINGS.callouts) {
			if (existingTypes.has(def.calloutType)) continue;
			const id = generateUniqueId("callout", usedCalloutIds);
			usedCalloutIds.add(id);
			callouts.push({ ...def, id });
		}
	}

	return {
		settings: { styles, callouts },
		migrated,
	};
}
