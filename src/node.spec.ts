import { ElementType } from "domelementtype";
import { Parser, type ParserOptions } from "htmlparser2";
import { describe, expect, it } from "vitest";

import Handler, {
    type DomHandlerOptions,
    type NodeWithChildren,
} from "./index.js";
// oxlint-disable-next-line import/no-namespace -- A namespace keeps node constructors and predicates together in tests.
import * as node from "./node.js";

describe("Nodes", () => {
    it("should serialize to a Jest snapshot", () => {
        const result = parse(
            "<html><!-- A Comment --><title>The Title</title><body>Hello world<input disabled type=text></body></html>",
        );
        expect(result).toMatchInlineSnapshot(`
            Document {
              "children": [
                <html>
                  <!-- A Comment -->
                  <title>
                    The Title
                  </title>
                  <body>
                    Hello world
                    <input
                      disabled=""
                      type="text"
                    />
                  </body>
                </html>,
              ],
              "endIndex": null,
              "next": null,
              "parent": null,
              "prev": null,
              "startIndex": null,
              "type": "root",
            }
        `);
    });

    it("should be cloneable", () => {
        const result = parse(
            `<html><!-- A Comment -->
                <!doctype html>
                <title>The Title</title>
                <body>Hello world<input disabled type=text></body>
                <script><![CDATA[secret script]]></script>
            </html>`,
        );
        expect(result.cloneNode(true)).toStrictEqual(result);
    });

    it("should preserve XML element types when cloning", () => {
        const result = parse("<script>text</script>", { xmlMode: true });
        const element = result.children[0];
        expect(element.type).toBe(ElementType.Tag);
        expect(element.cloneNode().type).toBe(ElementType.Tag);
        expect(result.cloneNode(true)).toStrictEqual(result);
    });

    it("should not clone recursively if not asked to", () => {
        const result = parse("<div foo=bar><div><div>");
        expect(result.cloneNode(true)).toStrictEqual(result);
        expect(result.cloneNode(false)).not.toStrictEqual(result);
        expect(result.cloneNode()).toHaveProperty("children", []);
    });

    it("should clone deeply nested nodes", () => {
        const root = new node.Element("div", {});
        let leaf = root;
        for (let depth = 0; depth < 100_000; depth++) {
            const child = new node.Element("div", {});
            child.parent = leaf;
            leaf.children.push(child);
            leaf = child;
        }

        let clone = root.cloneNode(true);
        let depth = 0;
        while (clone.children.length > 0) {
            const [child] = clone.children;
            expect(child.parent).toBe(clone);
            clone = child as node.Element;
            depth++;
        }
        expect(depth).toBe(100_000);
    });

    // The first 32 levels are cloned recursively, the levels below them on an explicit stack.
    const paths = [
        { path: "recursively", depth: 0 },
        { path: "on the explicit stack", depth: 32 },
    ];

    it.each(paths)(
        "should read descendants before their parent's attributes, without children added meanwhile, $path",
        ({ depth }) => {
            const text = new node.Text("original");
            // Reading the title changes the text and adds a child to the outer list.
            const attribs = {
                get title() {
                    text.data = "updated";
                    parent.children.push(new node.Text("added"));
                    return "label";
                },
            };
            const parent = new node.Element("div", attribs, [
                new node.Element("i", {}, [text]),
                new node.CDATA([new node.Text("data")]),
                new node.Element("b", attribs),
            ]);
            const document = new node.Document([parent]);
            document["x-mode"] = "quirks";

            const clone = descend(nest(document, depth).cloneNode(true), depth);
            expect(clone).toBeInstanceOf(node.Document);
            expect(clone).toHaveProperty("x-mode", "quirks");
            const { children } = (clone as node.Document)
                .children[0] as node.Element;
            expect(children).toHaveLength(3);
            const [italic, cdata, bold] = children;
            expect(italic).toHaveProperty(["children", 0, "data"], "original");
            expect(cdata).toBeInstanceOf(node.CDATA);
            expect(cdata).toHaveProperty(["children", 0, "data"], "data");
            expect(italic.next).toBe(cdata);
            expect(bold.prev).toBe(cdata);
        },
    );

    it.each(paths)(
        "should clone child lists into plain arrays, $path",
        ({ depth }) => {
            class List<T> extends Array<T> {}
            const single = new node.Element(
                "i",
                {},
                List.from([new node.Text("a")]),
            );
            const several = new node.Element(
                "b",
                {},
                List.from([new node.Text("b"), new node.Text("c")]),
            );
            const parent = new node.Element(
                "div",
                {},
                List.from([single, several]),
            );

            const clone = descend(
                nest(parent, depth).cloneNode(true),
                depth,
            ) as node.Element;
            const [italic, bold] = clone.children as node.Element[];
            for (const list of [
                clone.children,
                italic.children,
                bold.children,
            ]) {
                expect(Object.getPrototypeOf(list)).toBe(Array.prototype);
            }
            expect(italic).toHaveProperty(["children", 0, "data"], "a");
            expect(bold).toHaveProperty(["children", 1, "data"], "c");
            expect(bold.children[1].prev).toBe(bold.children[0]);
        },
    );

    it.each(paths)("should read each child list once, $path", ({ depth }) => {
        const inner = once(new node.Element("i", {}));
        const root = nest(once(inner), depth);
        expect(descend(root.cloneNode(true), depth)).toHaveProperty(
            ["children", 0, "children", 0, "name"],
            "i",
        );
    });

    it("should clone startIndex and endIndex", () => {
        const result = parse("<div foo=bar><div><div>", {
            withStartIndices: true,
            withEndIndices: true,
        }).children[0];
        const clone = result.cloneNode(true);
        expect(clone.startIndex).toBe(0);
        expect(clone.endIndex).toBe(23);
    });

    it("should throw an error when cloning unsupported types", () => {
        class Doctype extends node.Node {
            type = ElementType.Doctype;
            nodeType = Number.NaN;
        }
        const element = new Doctype();
        expect(() => element.cloneNode()).toThrow(
            "Not implemented yet: doctype",
        );
    });

    it("should detect tag types", () => {
        const result = parse("<div foo=bar><div><div>").children[0];

        expect(node.isTag(result)).toBe(true);
        expect(node.hasChildren(result)).toBe(true);

        expect(node.isCDATA(result)).toBe(false);
        expect(node.isText(result)).toBe(false);
        expect(node.isComment(result)).toBe(false);
        expect(node.isDirective(result)).toBe(false);
        expect(node.isDocument(result)).toBe(false);
    });

    it("should support using tagged types", () => {
        // We want to make sure TS is happy about the tagged types.
        const parent: node.ParentNode = new node.Document([]);

        setQuirks(parent);

        expect(parent).toHaveProperty("x-mode", "no-quirks");
    });
});

function setQuirks(element: node.ParentNode): void {
    if (element.type === ElementType.Root) {
        element["x-mode"] = "no-quirks";
    }
}

type Options = DomHandlerOptions & ParserOptions;
function parse(data: string, options: Options = {}): NodeWithChildren {
    const handler = new Handler((error) => {
        if (error) throw error;
    }, options);

    const parser = new Parser(handler, options);

    parser.end(data);

    return handler.root;
}

// Each list holds its child on the first read only.
function once(child: node.ChildNode): node.Element {
    const element = new node.Element("b", {});
    let wasRead = false;
    Object.defineProperty(element, "children", {
        get() {
            if (wasRead) return [];
            wasRead = true;
            return [child];
        },
    });
    return element;
}

function nest(child: node.ChildNode, depth: number): node.ChildNode {
    let result = child;
    for (let level = 0; level < depth; level++) {
        result = new node.Element("div", {}, [result]);
    }
    return result;
}

function descend(clone: node.Node, depth: number): node.Node {
    let result = clone;
    for (let level = 0; level < depth; level++) {
        result = (result as node.Element).children[0];
    }
    return result;
}
