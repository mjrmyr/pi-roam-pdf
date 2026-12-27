import assert from "node:assert/strict";
import { it } from "node:test";
import { bookmark } from "../destination.ts";

const subsection = { title: "7.1 Components", items: [], dest: "section" };
const chapter = { title: "7 Prototypische Implementierung", items: [subsection], dest: "chapter" };
const outline = [{ title: "List of figures", items: [], dest: null }, chapter];
it("uses bookmark numbering, not the physical page or outline index", () => {
	for (const name of ["Chapter 7", "7", "Kapitel 7", "Prototypische Implementierung"])
		assert.equal(bookmark(outline, name), chapter);
	assert.equal(bookmark(outline, "7.1"), subsection);
	assert.equal(bookmark(outline, "1"), undefined);
	assert.equal(bookmark([...outline, chapter], "7"), undefined);
});
