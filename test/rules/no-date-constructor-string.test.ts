import test from "node:test";
import { runOnBoth } from "../_setup.ts";
import rule from "../../dist/rules/no-date-constructor-string/index.js";

// Test cases for no-date-constructor-string rule
// Tests string literal autofixes, variable suggestions, and edge cases
test("no-date-constructor-string", () => {
  runOnBoth("no-date-constructor-string", rule, {
    valid: [
      // Valid date-fns usage
      `import { parseISO } from 'date-fns'; const d = parseISO('2024-10-11T00:00:00Z');`,
      `import { parse } from 'date-fns'; const d = parse('2024-10-11', 'yyyy-MM-dd', new Date());`,

      // Edge case: unknown type variables should not be flagged as strings
      `declare const unknownValue: unknown; const d = new Date(unknownValue as any);`,
      `const val: unknown = getValue(); const d = new Date(val as number);`,

      // Edge case: any type variables should not be flagged as strings
      `declare const anyValue: any; const d = new Date(anyValue);`,
      `const val: any = getInput(); const d = new Date(val);`,
    ],
    invalid: [
      {
        // Template literals with expressions require type checker to
        // resolve the resulting identifier `template` to string.
        typeAwareOnly: true,
        code: `declare const unknownStr: unknown; const template = \`\${unknownStr}\`; const d = new Date(template);`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISO",
                output: `import { parseISO } from 'date-fns';\ndeclare const unknownStr: unknown; const template = \`\${unknownStr}\`; const d = parseISO(template);`,
              },
              {
                messageId: "suggestParse",
                output: `import { parse } from 'date-fns';\ndeclare const unknownStr: unknown; const template = \`\${unknownStr}\`; const d = parse(template, 'yyyy-MM-dd', new Date());`,
              },
            ],
          },
        ],
      },
      {
        // String() constructor call needs the type checker to resolve
        // `str` to a string.
        typeAwareOnly: true,
        code: `declare const anyStr: any; const str = String(anyStr); const d = new Date(str);`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISO",
                output: `import { parseISO } from 'date-fns';\ndeclare const anyStr: any; const str = String(anyStr); const d = parseISO(str);`,
              },
              {
                messageId: "suggestParse",
                output: `import { parse } from 'date-fns';\ndeclare const anyStr: any; const str = String(anyStr); const d = parse(str, 'yyyy-MM-dd', new Date());`,
              },
            ],
          },
        ],
      },
      {
        // Test case: ISO literal should get automatic fix to parseISO
        code: `const d = new Date('2024-10-11T00:00:00Z');`,
        output: `import { parseISO } from 'date-fns';\nconst d = parseISO('2024-10-11T00:00:00Z');`,
        errors: [{ messageId: "banNewDateString" }],
      },
      {
        // Non-ISO literal → suggestions to parse/parseISO; keep code, no output
        code: `const d = new Date('10/11/2024');`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISO",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('10/11/2024');`,
              },
              {
                messageId: "suggestParse",
                output: `import { parse } from 'date-fns';\nconst d = parse('10/11/2024', 'yyyy-MM-dd', new Date());`,
              },
            ],
          },
        ],
      },
      {
        // Date.parse literal ISO → autofix that keeps the number
        code: `const t = Date.parse('2024-10-11T00:00:00Z');`,
        output: `import { parseISO } from 'date-fns';\nconst t = parseISO('2024-10-11T00:00:00Z').getTime();`,
        errors: [{ messageId: "banDateParse" }],
      },
      {
        // Date-time without an offset: both read local time → autofix
        code: `const d = new Date('2024-01-01T10:00');`,
        output: `import { parseISO } from 'date-fns';\nconst d = parseISO('2024-01-01T10:00');`,
        errors: [{ messageId: "banNewDateString" }],
      },
      {
        code: `const d = new Date('2024-01-01T10:00:00.250+05:30');`,
        output: `import { parseISO } from 'date-fns';\nconst d = parseISO('2024-01-01T10:00:00.250+05:30');`,
        errors: [{ messageId: "banNewDateString" }],
      },
      {
        // Date-only: new Date reads UTC midnight, parseISO local midnight
        code: `const d = new Date('1980-05-17');`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISOUtc",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('1980-05-17T00:00:00Z');`,
              },
              {
                messageId: "suggestParseISOLocal",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('1980-05-17');`,
              },
            ],
          },
        ],
      },
      {
        code: `const d = new Date('2024');`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISOUtc",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('2024-01-01T00:00:00Z');`,
              },
              {
                messageId: "suggestParseISOLocal",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('2024');`,
              },
            ],
          },
        ],
      },
      {
        code: "const d = new Date(`2024-01`);",
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISOUtc",
                output:
                  "import { parseISO } from 'date-fns';\nconst d = parseISO(`2024-01-01T00:00:00Z`);",
              },
              {
                messageId: "suggestParseISOLocal",
                output:
                  "import { parseISO } from 'date-fns';\nconst d = parseISO(`2024-01`);",
              },
            ],
          },
        ],
      },
      {
        // Forms new Date does not define
        code: `const d = new Date('20240101');`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISOLocal",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('20240101');`,
              },
            ],
          },
        ],
      },
      {
        code: `const d = new Date('2024-W01-1');`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISOLocal",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('2024-W01-1');`,
              },
            ],
          },
        ],
      },
      {
        code: `const d = new Date('2024-01-01T10Z');`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISOOffset",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('2024-01-01T10Z');`,
              },
            ],
          },
        ],
      },
      {
        code: `const d = new Date('2024-01-01T24:00');`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISOLocal",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('2024-01-01T24:00');`,
              },
            ],
          },
        ],
      },
      {
        // parseISO computes 1004.999… ms here
        code: `const d = new Date('1970-01-01T00:00:01.005Z');`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISOOffset",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('1970-01-01T00:00:01.005Z');`,
              },
            ],
          },
        ],
      },
      {
        code: `const d = new Date('2024-01-01T10:00:00.5+0100');`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISOOffset",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('2024-01-01T10:00:00.5+0100');`,
              },
            ],
          },
        ],
      },
      {
        // Calendar-invalid: new Date rolls over to March, parseISO rejects
        code: `const d = new Date('2024-02-30T10:00Z');`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISO",
                output: `import { parseISO } from 'date-fns';\nconst d = parseISO('2024-02-30T10:00Z');`,
              },
              {
                messageId: "suggestParse",
                output: `import { parse } from 'date-fns';\nconst d = parse('2024-02-30T10:00Z', 'yyyy-MM-dd', new Date());`,
              },
            ],
          },
        ],
      },
      {
        code: `const kind = typeof Date.parse('2024-01-01T00:00:00Z');`,
        output: `import { parseISO } from 'date-fns';\nconst kind = typeof parseISO('2024-01-01T00:00:00Z').getTime();`,
        errors: [{ messageId: "banDateParse" }],
      },
      {
        code: `const later = Date.parse('2024-01-01T00:00:00Z') + 60_000;`,
        output: `import { parseISO } from 'date-fns';\nconst later = parseISO('2024-01-01T00:00:00Z').getTime() + 60_000;`,
        errors: [{ messageId: "banDateParse" }],
      },
      {
        code: "const label = `at=${Date.parse('2024-01-01T00:00:00Z')}`;",
        output:
          "import { parseISO } from 'date-fns';\nconst label = `at=${parseISO('2024-01-01T00:00:00Z').getTime()}`;",
        errors: [{ messageId: "banDateParse" }],
      },
      {
        code: `const body = JSON.stringify({ at: Date.parse('2024-01-01T00:00:00Z') });`,
        output: `import { parseISO } from 'date-fns';\nconst body = JSON.stringify({ at: parseISO('2024-01-01T00:00:00Z').getTime() });`,
        errors: [{ messageId: "banDateParse" }],
      },
      {
        code: `const equal = Date.parse('2024-01-01T00:00:00Z') === Date.parse('2024-01-01T00:00:00Z');`,
        output: [
          `import { parseISO } from 'date-fns';\nconst equal = parseISO('2024-01-01T00:00:00Z').getTime() === Date.parse('2024-01-01T00:00:00Z');`,
          `import { parseISO } from 'date-fns';\nconst equal = parseISO('2024-01-01T00:00:00Z').getTime() === parseISO('2024-01-01T00:00:00Z').getTime();`,
        ],
        errors: [{ messageId: "banDateParse" }, { messageId: "banDateParse" }],
      },
      {
        code: `const t = Date.parse('2024-01-01');`,
        errors: [
          {
            messageId: "banDateParse",
            suggestions: [
              {
                messageId: "suggestParseISOUtc",
                output: `import { parseISO } from 'date-fns';\nconst t = parseISO('2024-01-01T00:00:00Z').getTime();`,
              },
              {
                messageId: "suggestParseISOLocal",
                output: `import { parseISO } from 'date-fns';\nconst t = parseISO('2024-01-01').getTime();`,
              },
            ],
          },
        ],
      },
      {
        code: `const t = Date.parse('10/11/2024');`,
        errors: [
          {
            messageId: "banDateParse",
            suggestions: [
              {
                messageId: "suggestParseISO",
                output: `import { parseISO } from 'date-fns';\nconst t = parseISO('10/11/2024').getTime();`,
              },
              {
                messageId: "suggestParse",
                output: `import { parse } from 'date-fns';\nconst t = parse('10/11/2024', 'yyyy-MM-dd', new Date()).getTime();`,
              },
            ],
          },
        ],
      },
      {
        code: `declare const s: string; const t = Date.parse(s);`,
        errors: [
          {
            messageId: "banDateParse",
            suggestions: [
              {
                messageId: "suggestParseISO",
                output: `import { parseISO } from 'date-fns';\ndeclare const s: string; const t = parseISO(s).getTime();`,
              },
              {
                messageId: "suggestParse",
                output: `import { parse } from 'date-fns';\ndeclare const s: string; const t = parse(s, 'yyyy-MM-dd', new Date()).getTime();`,
              },
            ],
          },
        ],
      },
      {
        code: `const t = Date.parse('2024-01-01T10Z');`,
        errors: [
          {
            messageId: "banDateParse",
            suggestions: [
              {
                messageId: "suggestParseISOOffset",
                output: `import { parseISO } from 'date-fns';\nconst t = parseISO('2024-01-01T10Z').getTime();`,
              },
            ],
          },
        ],
      },
      {
        // Variable string → suggestions (parseISO primary)
        code: `declare const s: string; const d = new Date(s);`,
        errors: [
          {
            messageId: "banNewDateString",
            suggestions: [
              {
                messageId: "suggestParseISO",
                output: `import { parseISO } from 'date-fns';\ndeclare const s: string; const d = parseISO(s);`,
              },
              {
                messageId: "suggestParse",
                output: `import { parse } from 'date-fns';\ndeclare const s: string; const d = parse(s, 'yyyy-MM-dd', new Date());`,
              },
            ],
          },
        ],
      },

      // Template literals with expressions are not detected as strings by the rule
      // (moved to valid section)
    ],
  });
});
