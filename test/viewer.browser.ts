import assert from "node:assert/strict";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	BACKGROUND_CONTEXT as context,
	idOf,
	pathSegments,
	sessionOf,
	ThingsList,
	until,
	uuidv7,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { makeWorkspace, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, AgentKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	BROWSER_SKIP,
	callAnswer,
	DESKTOP,
	ids,
	openPage,
	owner,
	TEST_MODEL_PROVIDER,
	testModelProvider,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";

const plugin = fileURLToPath(new URL("..", import.meta.url));
const file = fileURLToPath(new URL("sample.pdf", import.meta.url));
const code = `
const navigate = tools.mjrmyr__pdf_viewer__navigate;
return [
await navigate({kind:"page",value:"2"}),
await navigate({kind:"search",value:"Pineapple"}),
await navigate({kind:"search",value:"NotInThisDocument"}),
await navigate({kind:"clear",value:""}),
await navigate({kind:"highlight",value:"Blueberry"})
];
`;
it(
	"opens PDFs in the selectable File viewer by default and navigates from the session agent",
	{ skip: BROWSER_SKIP },
	async (test) => {
		const root = await mkdtemp(join(tmpdir(), "pdf-plugin-"));
		test.after(() => rm(root, { recursive: true, force: true }));
		const localSource = join(root, "dir-pdf-viewer");
		await cp(plugin, localSource, {
			recursive: true,
			filter: (path) => !["node_modules", ".agent", ".git"].includes(basename(path)),
		});
		const page = await openPage(
			{ plugins: [localSource, TEST_MODEL_PROVIDER], viewport: DESKTOP, as: owner },
			context,
		);
		try {
			const { server, browser, as: by } = page;
			const workspace = await server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);
			const machine = await server.host.root(
				async (ctx) =>
					until(
						(await ctx.get(OneThing, { kind: ThisDevice.name })).thing,
						(id) => id !== "",
						within("device", ctx),
					),
				context,
			);
			const script = [callAnswer("codemode", { code }), "Done."];
			const provider = await testModelProvider(server, { workspace, by, script }, context);
			const session = await server.host.root(async (ctx) => {
				const things = await ctx.get(Things, {});
				const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
				const made = await makeWorkspace(
					things,
					SessionWorkspace,
					{ workspace, name: "Reader", input: { model }, by: { kind: "person", person: by.person } },
					ctx,
				);
				return sessionOf(made.workspace);
			}, context);
			await page.open(
				`/w/${workspace}/${session}/-/~side/pi.files.file/${machine}/${pathSegments(file).map(encodeURIComponent).join("/")}?app=pi.coding.app`,
			);
			await browser.wait(
				`document.hasFocus() && document.querySelector('[data-coding-area] [contenteditable="true"]') !== null`,
			);
			await browser.wait(
				`document.querySelector('[data-files-shown="mjrmyr.pdf-viewer.pdf"] .textLayer span') !== null`,
			);
			const client = await server.client(by, context);
			const message = await client.root(async (ctx) => {
				const agents = await ctx.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
				const [row] = (await until(agents.list, (list) => list.rows.length > 0, within("agent", ctx))).rows;
				const agent = await ctx.get(AgentKind.contract, { workspace: session, thing: idOf(AgentKind, row!)! });
				const conversation = (await until(agent.main, (key) => key !== null, within("conversation", ctx)))!;
				const feed = await ctx.get(AgentConversation, { session, conversation });
				await withTicks(feed, "send")!.submit(
					{ parts: ["Go to page two, search and highlight."], whenBusy: "steer", requestId: uuidv7() },
					ctx,
				);
				function toolResult(current: unknown) {
					return (current as ConversationView | null)?.entries.find((record) => record.kind === "pi.tool-result")
						?.model?.[0];
				}
				const answered = await until(
					withTicks(feed, "read")!.view,
					(current) => toolResult(current) !== undefined,
					within("code mode result", ctx),
				);
				return toolResult(answered);
			}, context);
			assert.equal(message?.role, "toolResult");
			const output = message.content.map((part) => (part.type === "text" ? part.text : "")).join("");
			assert.ok(!message.isError, output);
			for (const expected of [
				"Done.",
				"Found a match. Page 1.",
				"No match in the PDF text.",
				"Cleared highlights.",
				"Highlighted matches. Page 2.",
			])
				assert.ok(output.includes(expected), output);
			await browser.wait(`document.querySelectorAll('[data-page-number="2"] .textLayer .highlight').length === 2`);
			assert.deepEqual(browser.errors, []);
		} finally {
			await page.close(context);
		}
	},
);
