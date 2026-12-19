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

describe("DomHandler", () => {
    const fixtures = readdirSync(basePath)
        .filter((name) => name.endsWith(".json"))
        .map((name) => resolve(basePath, name))
        .map(
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The checked-in test fixtures use the Fixture schema.
            (path) => JSON.parse(readFileSync(path, "utf8")) as Fixture,
        );

    it.each(fixtures)("$name", ({ html, options = {}, expected }) => {
        const [streamed, complete] = parse(html, options);

        expect(streamed).toStrictEqual(complete);
        compare(streamed, expected);
    });

    it("preserves options when callback is explicitly null", () => {
        const closed: string[] = [];
        const options: DomHandlerOptions = {
            withStartIndices: true,
            withEndIndices: true,
            xmlMode: true,
        };

        const handler = new Handler(null, options, (element) => {
            closed.push(element.name);
        });
        const parser = new Parser(handler, { xmlMode: true });
        parser.parseComplete("<script>x</script>");

        expect(handler.dom).toHaveLength(1);
        const [element] = handler.dom;
        expect(element.type).toBe("tag");
        expect(element.startIndex).toBe(0);
        expect(element.endIndex).toBe(17);
        expect(closed).toEqual(["script"]);

        // Backwards-compatible skipped-argument forms remain supported.
        const recordClosed = (element: { name: string }) => {
            closed.push(element.name);
        };
        const LegacyHandler = Handler as unknown as new (
            ...parameters: unknown[]
        ) => Handler;

        const optionsOnly = new LegacyHandler(options, recordClosed);
        new Parser(optionsOnly, { xmlMode: true }).parseComplete("<a/>");
        expect(optionsOnly.dom[0].startIndex).toBe(0);
        expect(optionsOnly.dom[0].endIndex).toBe(3);
        expect(closed).toEqual(["script", "a"]);

        const nullAndElementCB = new LegacyHandler(null, recordClosed);
        new Parser(nullAndElementCB).parseComplete("<b/>");
        expect(nullAndElementCB.dom[0].startIndex).toBeNull();
        expect(closed).toEqual(["script", "a", "b"]);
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
