import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const vendor = new URL("../vendor/", import.meta.url);
await mkdir(vendor, { recursive: true });
await build({
	entryPoints: [fileURLToPath(import.meta.resolve("pdfjs-dist"))],
	outfile: fileURLToPath(new URL("pdf.mjs", vendor)),
	bundle: true,
	format: "esm",
	platform: "browser",
	minify: true,
	legalComments: "eof",
	define: { "import.meta.url": '""', process: "undefined" },
});
await copyFile(
	fileURLToPath(import.meta.resolve("pdfjs-dist/build/pdf.worker.min.mjs")),
	new URL("pdf.worker.min.mjs", vendor),
);
await copyFile(fileURLToPath(import.meta.resolve("pdfjs-dist/LICENSE")), new URL("LICENSE", vendor));
await build({
	entryPoints: [fileURLToPath(import.meta.resolve("pdfjs-dist/web/pdf_viewer.mjs"))],
	outfile: fileURLToPath(new URL("viewer.mjs", vendor)),
	bundle: true,
	format: "esm",
	platform: "browser",
	minify: true,
	legalComments: "eof",
	define: { "import.meta.url": '""', process: "undefined" },
});
const css = await readFile(fileURLToPath(import.meta.resolve("pdfjs-dist/web/pdf_viewer.css")), "utf8");
await writeFile(
	new URL("style.mjs", vendor),
	`export default ${JSON.stringify(`@scope ([data-pdf-file]) {${css.replaceAll(":root", ":scope")}}`)};\n`,
);
