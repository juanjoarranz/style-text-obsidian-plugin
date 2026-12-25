import test from "node:test";
import assert from "node:assert/strict";

import {
	applyCalloutToText,
	applyCssStyleToText,
	buildCalloutHeader,
	findWrappingStyleTagOffsets,
	generateUniqueId,
	migrateSettings,
	parseCalloutHeader,
	removeCalloutFromText,
	removeStyleFromText,
} from "../src/formatting.ts";
import { CUSTOM_CALLOUT_TYPE } from "../src/types.ts";
import type { CalloutStyle } from "../src/types.ts";

test("applyCssStyleToText uses <mark> for background-color and <span> otherwise", () => {
	assert.equal(
		applyCssStyleToText("hello", { css: "font-size: 20px; color: orange" }),
		'<span style="font-size: 20px; color: orange">hello</span>'
	);
	assert.equal(
		applyCssStyleToText("hello", { css: "background-color: #fff88f; color: black" }),
		'<mark style="background-color: #fff88f; color: black">hello</mark>'
	);
});

test("buildCalloutHeader builds standard and custom headers", () => {
	assert.equal(
		buildCalloutHeader({
			calloutType: "info",
			fold: "collapsed",
			title: "",
			firstLineAsTitle: true,
			customSyntax: "",
		}),
		"> [!info]-"
	);
	assert.equal(
		buildCalloutHeader({
			calloutType: "warning",
			fold: "expanded",
			title: "Watch out",
			firstLineAsTitle: false,
			customSyntax: "",
		}),
		"> [!warning]+ Watch out"
	);
	assert.equal(
		buildCalloutHeader({
			calloutType: CUSTOM_CALLOUT_TYPE,
			fold: "collapsed",
			title: "",
			firstLineAsTitle: true,
			customSyntax: "> [!my-custom|left]-",
		}),
		"> [!my-custom|left]-"
	);
});

test("applyCalloutToText handles firstLineAsTitle=true (default) for single-line, multi-line, and empty selection", () => {
	const infoCallout: CalloutStyle = {
		id: "callout1",
		name: "Callout Info",
		calloutType: "info",
		fold: "collapsed",
		title: "",
		firstLineAsTitle: true,
		customSyntax: "",
		contextMenu: true,
	};

	assert.equal(
		applyCalloutToText("My Title\nLine 1\nLine 2", infoCallout),
		"> [!info]- My Title\n> Line 1\n> Line 2"
	);
	assert.equal(
		applyCalloutToText("Just Title", infoCallout),
		"> [!info]- Just Title"
	);
	assert.equal(
		applyCalloutToText("", infoCallout),
		"> [!info]- "
	);
	// Windows CRLF normalization
	assert.equal(
		applyCalloutToText("Title\r\nBody A\r\nBody B", infoCallout),
		"> [!info]- Title\n> Body A\n> Body B"
	);
});

test("applyCalloutToText handles firstLineAsTitle=false (body mode) with optional fixed title", () => {
	const warnCallout: CalloutStyle = {
		id: "callout2",
		name: "Callout Warning",
		calloutType: "warning",
		fold: "none",
		title: "Important",
		firstLineAsTitle: false,
		customSyntax: "",
		contextMenu: true,
	};

	assert.equal(
		applyCalloutToText("Line 1\nLine 2", warnCallout),
		"> [!warning] Important\n> Line 1\n> Line 2"
	);
	assert.equal(
		applyCalloutToText("", warnCallout),
		"> [!warning] Important\n> "
	);
});

test("removeStyleFromText strips span and mark tags while keeping Markdown and angle brackets", () => {
	assert.equal(
		removeStyleFromText('<span style="color: red">Hello **world**</span>'),
		"Hello **world**"
	);
	assert.equal(
		removeStyleFromText('<mark style="background-color: yellow"><span style="font-size: 20px">Nested</span></mark>'),
		"Nested"
	);
	assert.equal(
		removeStyleFromText('<span style="color: blue">x < y && y > z\nline 2</span>'),
		"x < y && y > z\nline 2"
	);
});

test("removeCalloutFromText unwraps callout header and blockquote body cleanly", () => {
	assert.equal(
		removeCalloutFromText("> [!info]- My Title\n> Line 1\n> Line 2"),
		"My Title\nLine 1\nLine 2"
	);
	assert.equal(
		removeCalloutFromText("> [!warning]+\n> Body line 1\n> Body line 2"),
		"Body line 1\nBody line 2"
	);
	assert.equal(
		removeCalloutFromText("> [!my-custom|left]-\n> Custom body"),
		"Custom body"
	);
	// Partial body lines without header
	assert.equal(
		removeCalloutFromText("> Line A\n> Line B"),
		"Line A\nLine B"
	);
});

test("parseCalloutHeader parses standard and custom callout headers", () => {
	assert.deepEqual(parseCalloutHeader("> [!info]-"), {
		calloutType: "info",
		fold: "collapsed",
		title: "",
		isStandard: true,
		customSyntax: "",
	});
	assert.deepEqual(parseCalloutHeader("> [!tip]+ Quick Tip"), {
		calloutType: "tip",
		fold: "expanded",
		title: "Quick Tip",
		isStandard: true,
		customSyntax: "",
	});
	assert.deepEqual(parseCalloutHeader("> [!custom-box]-"), {
		calloutType: CUSTOM_CALLOUT_TYPE,
		fold: "collapsed",
		title: "",
		isStandard: false,
		customSyntax: "> [!custom-box]-",
	});
});

test("migrateSettings preserves positional IDs for v0.1.0 styles and migrates legacy > callouts without duplicates", () => {
	const legacyData = {
		styles: [
			{ name: "Green Highlight", css: "background-color: #1EFF00; color: black", contextMenu: true },
			{ name: "Super Big", css: "font-size: 28px;", contextMenu: true },
			{ name: "Callout Info", css: "> [!info]-", contextMenu: true },
		],
	};

	const { settings, migrated } = migrateSettings(legacyData);
	assert.equal(migrated, true);
	assert.equal(settings.styles.length, 2);
	assert.equal(settings.styles[0].id, "style1");
	assert.equal(settings.styles[1].id, "style2");

	// Migrated Callout Info + remaining defaults (Warning & Tip), no duplicate Info
	assert.equal(settings.callouts.length, 3);
	assert.equal(settings.callouts[0].name, "Callout Info");
	assert.equal(settings.callouts[0].calloutType, "info");
	assert.equal(settings.callouts[0].fold, "collapsed");
	assert.equal(settings.callouts[0].firstLineAsTitle, true);
	assert.equal(settings.callouts[1].calloutType, "warning");
	assert.equal(settings.callouts[2].calloutType, "tip");
});

test("generateUniqueId finds the lowest unused id", () => {
	assert.equal(generateUniqueId("style", ["style1", "style2", "style4"]), "style3");
	assert.equal(generateUniqueId("callout", []), "callout1");
});

test("applyCssStyleToText replaces existing CSS style directly without nesting", () => {
	const existing = '<mark style="background-color: #1EFF00; color: black">Hello world</mark>';
	assert.equal(
		applyCssStyleToText(existing, { css: "font-size: 20px; color: orange" }),
		'<span style="font-size: 20px; color: orange">Hello world</span>'
	);

	const existingSpan = '<span style="font-size: 28px;">Big title</span>';
	assert.equal(
		applyCssStyleToText(existingSpan, { css: "background-color: #fff88f; color: black" }),
		'<mark style="background-color: #fff88f; color: black">Big title</mark>'
	);
});

test("findWrappingStyleTagOffsets detects surrounding span/mark wrappers for Live Preview selections", () => {
	const line = 'Before <mark style="background-color: #1EFF00; color: black">Hello world</mark> after';
	const selStart = line.indexOf("Hello world");
	const selEnd = selStart + "Hello world".length;
	const offsets = findWrappingStyleTagOffsets(line.slice(0, selStart), line.slice(selEnd));
	assert.deepEqual(offsets, {
		beforeChars: '<mark style="background-color: #1EFF00; color: black">'.length,
		afterChars: "</mark>".length,
	});

	// Partial selection inside a styled phrase must NOT expand
	const partialStart = line.indexOf("world");
	const partialEnd = partialStart + "world".length;
	assert.equal(
		findWrappingStyleTagOffsets(line.slice(0, partialStart), line.slice(partialEnd)),
		null
	);
});

test("applyCalloutToText replaces only the callout header/type when an existing callout is selected", () => {
	const warningCallout: CalloutStyle = {
		id: "callout2",
		name: "Callout Warning",
		calloutType: "warning",
		fold: "collapsed",
		title: "",
		firstLineAsTitle: true,
		customSyntax: "",
		contextMenu: true,
	};

	const existingCallout =
		"> [!example]- Further Reading & References\n> Explore the official docs for details.";
	assert.equal(
		applyCalloutToText(existingCallout, warningCallout),
		"> [!warning]- Further Reading & References\n> Explore the official docs for details."
	);

	// Header-only selection
	assert.equal(
		applyCalloutToText("> [!info]+ Quick Note", warningCallout),
		"> [!warning]- Quick Note"
	);

	// Existing callout with no title, switching to expanded tip
	const expandedTip: CalloutStyle = {
		id: "callout3",
		name: "Callout Tip",
		calloutType: "tip",
		fold: "expanded",
		title: "",
		firstLineAsTitle: true,
		customSyntax: "",
		contextMenu: true,
	};
	assert.equal(
		applyCalloutToText("> [!note]\n> Body line 1\n> Body line 2", expandedTip),
		"> [!tip]+\n> Body line 1\n> Body line 2"
	);
});
