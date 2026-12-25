export interface Style {
	id: string;
	name: string;
	css: string;
	contextMenu: boolean;
}

export type CalloutFold = "none" | "expanded" | "collapsed";

export interface CalloutStyle {
	id: string;
	name: string;
	calloutType: string;
	fold: CalloutFold;
	title: string;
	firstLineAsTitle: boolean;
	customSyntax: string;
	contextMenu: boolean;
}

export interface StyleTextSettings {
	styles: Style[];
	callouts: CalloutStyle[];
}

export interface CalloutTypeOption {
	value: string;
	label: string;
}

export const CUSTOM_CALLOUT_TYPE = "__custom__";

export const STANDARD_CALLOUT_TYPES: readonly CalloutTypeOption[] = [
	{ value: "note", label: "Note" },
	{ value: "abstract", label: "Abstract" },
	{ value: "summary", label: "Summary" },
	{ value: "tldr", label: "TL;DR" },
	{ value: "info", label: "Info" },
	{ value: "todo", label: "Todo" },
	{ value: "tip", label: "Tip" },
	{ value: "hint", label: "Hint" },
	{ value: "important", label: "Important" },
	{ value: "success", label: "Success" },
	{ value: "check", label: "Check" },
	{ value: "done", label: "Done" },
	{ value: "question", label: "Question" },
	{ value: "help", label: "Help" },
	{ value: "faq", label: "FAQ" },
	{ value: "warning", label: "Warning" },
	{ value: "caution", label: "Caution" },
	{ value: "attention", label: "Attention" },
	{ value: "failure", label: "Failure" },
	{ value: "missing", label: "Missing" },
	{ value: "danger", label: "Danger" },
	{ value: "error", label: "Error" },
	{ value: "bug", label: "Bug" },
	{ value: "example", label: "Example" },
	{ value: "quote", label: "Quote" },
	{ value: "cite", label: "Cite" },
];

export const STANDARD_CALLOUT_TYPE_SET: ReadonlySet<string> = new Set(
	STANDARD_CALLOUT_TYPES.map((t) => t.value)
);

export const DEFAULT_SETTINGS: StyleTextSettings = {
	styles: [
		{ id: "style1", name: "Super Big", css: "font-size: 28px;", contextMenu: true },
		{ id: "style2", name: "Super Big Yellow Highlight", css: "font-size: 28px; background-color: #fff88f; color: black", contextMenu: false },
		{ id: "style3", name: "Big", css: "font-size: 24px", contextMenu: false },
		{ id: "style4", name: "Big Green Highlight", css: "font-size: 24px; background-color: #1EFF00; color: black", contextMenu: true },
		{ id: "style5", name: "Large", css: "font-size: 20px", contextMenu: false },
		{ id: "style6", name: "Large Yellow", css: "font-size: 20px; color: yellow", contextMenu: false },
		{ id: "style7", name: "Large Orange", css: "font-size: 20px; color: orange", contextMenu: true },
		{ id: "style8", name: "Large Red", css: "font-size: 20px; color: red", contextMenu: false },
		{ id: "style9", name: "Green Highlight", css: "background-color: #1EFF00; color: black", contextMenu: true },
		{ id: "style10", name: "Yellow Highlight", css: "background-color: #fff88f; color: black", contextMenu: true },
	],
	callouts: [
		{
			id: "callout1",
			name: "Callout Info",
			calloutType: "info",
			fold: "collapsed",
			title: "",
			firstLineAsTitle: true,
			customSyntax: "",
			contextMenu: true,
		},
		{
			id: "callout2",
			name: "Callout Warning",
			calloutType: "warning",
			fold: "collapsed",
			title: "",
			firstLineAsTitle: true,
			customSyntax: "",
			contextMenu: true,
		},
		{
			id: "callout3",
			name: "Callout Tip",
			calloutType: "tip",
			fold: "collapsed",
			title: "",
			firstLineAsTitle: true,
			customSyntax: "",
			contextMenu: true,
		},
	],
};
