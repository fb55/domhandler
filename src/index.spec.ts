import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { Parser, type ParserOptions } from "htmlparser2";
import { describe, expect, it } from "vitest";

import Handler, { type DomHandlerOptions, type Node } from "./index.js";

const basePath = resolve(import.meta.dirname, "__fixtures__");

interface Fixture {
    name: string;
    html: string;
    options?: DomHandlerOptions & ParserOptions;
    expected: unknown;
}

// oxlint-disable-next-line vitest/prefer-lowercase-title -- The name of the class.
describe("DomHandler", () => {
    // oxlint-disable-next-line node/no-sync -- The suite lists its fixtures while it loads.
    const fixtures = readdirSync(basePath)
        .filter((name) => name.endsWith(".json"))
        .map((name) => resolve(basePath, name))
        .map(
            // oxlint-disable-next-line node/no-sync, typescript/no-unsafe-type-assertion -- The suite reads its fixtures while it loads, and all of them use the `Fixture` schema.
            (path) => JSON.parse(readFileSync(path, "utf8")) as Fixture,
        );

    it.each(fixtures)("$name", ({ html, options = {}, expected }) => {
        const [streamed, complete] = parse(html, options);

        expect(streamed).toStrictEqual(complete);

        compare(streamed, expected);
    });

    it("preserves options when callback is explicitly null", () => {
        const handler = new Handler(null, {
            withStartIndices: true,
            withEndIndices: true,
            xmlMode: true,
        });
        new Parser(handler, { xmlMode: true }).parseComplete(
            "<script>x</script>",
        );

        const [element] = handler.dom;

        expect(element.type).toBe("tag");
        expect(element.startIndex).toBe(0);
        expect(element.endIndex).toBe(17);
    });

    it("sets the end index of CDATA text that gets no text event", () => {
        const handler = new Handler(null, { withEndIndices: true });
        handler.onparserinit({ startIndex: 3, endIndex: 14 });
        handler.oncdatastart();
        handler.oncdataend();

        expect(handler.dom[0]).toMatchObject({
            endIndex: 14,
            children: [{ startIndex: null, endIndex: 14 }],
        });
    });
});

function parse(
    data: string,
    options: DomHandlerOptions & ParserOptions,
): [Node[], Node[]] {
    const results: Node[][] = [];

    const handler = new Handler((error: Error | null, actual: Node[]) => {
        expect(error).toBeNull();

        results.push(actual);
    }, options);

    const parser = new Parser(handler, options);

    // First, try to run the fixture via chunks
    for (let index = 0; index < data.length; index++) {
        parser.write(data.charAt(index));
    }

    parser.end();

    // Then parse everything
    parser.parseComplete(data);

    return [results[0], results[1]];
}

function compare(actual: unknown, expected: unknown): void {
    if (
        typeof expected !== "object" ||
        expected === null ||
        typeof actual !== "object" ||
        actual === null
    ) {
        // oxlint-disable-next-line vitest/no-conditional-expect -- The recursive comparison checks primitive values and null directly.
        expect(actual).toBe(expected);
    } else {
        for (const [property, value] of Object.entries(expected)) {
            // oxlint-disable-next-line vitest/no-conditional-expect -- The recursive comparison checks each expected object property.
            expect(actual).toHaveProperty([property]);

            compare(Reflect.get(actual, property), value);
        }
    }
}
