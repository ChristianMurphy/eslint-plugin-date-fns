import test from "node:test";
import { runOnBoth } from "../_setup.ts";
import rule from "../../dist/rules/no-date-mutation/index.js";

test("no-date-mutation: valid cases", () => {
  runOnBoth("no-date-mutation", rule, {
    valid: [
      // date-fns usage - should NOT trigger
      `import { set } from 'date-fns'; let d = new Date(); d = set(d, { hours: 14 });`,
      `import { addMonths } from 'date-fns'; let d = new Date(); d = addMonths(d, 1);`,
      `import { startOfDay } from 'date-fns'; let d = new Date(); d = startOfDay(d);`,

      // Non-Date objects with setters
      `class MyClass { setHours(h: number) {} } const obj = new MyClass(); obj.setHours(5);`,
      `const obj = { setHours: (h: number) => {} }; obj.setHours(5);`,

      // Shadowed Date
      `function demo() { const Date = class {}; const d = new Date(); d.setHours(5); }`,
      `{ const Date = class {}; const d = new Date(); d.setHours(5); }`,

      // Getters only (no mutation)
      `const d = new Date(); const h = d.getHours();`,
      `const d = new Date(); const m = d.getMonth();`,
      `const d = new Date(); console.log(d.getTime());`,

      // Optional chaining (not handled yet)
      `declare const d: Date | null; d?.setHours(5);`,

      // Spread argument (not handled yet), also on a const binding
      `const d = new Date(); declare const parts: [number]; d.setHours(...parts);`,
    ],
    invalid: [],
  });
});

test("no-date-mutation: basic detection", () => {
  runOnBoth("no-date-mutation", rule, {
    valid: [],
    invalid: [
      // Legacy setYear - not yet handled
      {
        code: `let d = new Date(); d.setYear(2024);`,
        errors: [{ messageId: "mutatingDate" }],
      },
      {
        code: `const d = new Date(); d.setYear(99);`,
        errors: [{ messageId: "mutatingDate", suggestions: [] }],
      },

      // Arithmetic patterns (optimized to add*/sub*)
      {
        code: `let d = new Date(); d.setHours(d.getHours() + 1);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addHours } from 'date-fns';\nlet d = new Date(); d = addHours(d, 1);`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setDate(d.getDate() - 7);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { subWeeks } from 'date-fns';\nlet d = new Date(); d = subWeeks(d, 1);`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setMonth(d.getMonth() + 1);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addMonths } from 'date-fns';\nlet d = new Date(); d = addMonths(d, 1);`,
              },
            ],
          },
        ],
      },

      // Consecutive setters - merged into single set() call
      {
        code: `let d = new Date();\nd.setFullYear(2024);\nd.setMonth(5);\nd.setDate(15);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date();\nd = set(d, { year: 2024, month: 5, date: 15 });`,
              },
            ],
          },
          { messageId: "mutatingDate" },
          { messageId: "mutatingDate" },
        ],
      },

      // With identifier declared const (reported without a rewrite)
      {
        code: `declare const d: Date; d.setHours(5);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: { reason: '"d" cannot be reassigned' },
            suggestions: [],
          },
        ],
      },

      // globalThis.Date (rewrite suggested)
      {
        code: `let d = new globalThis.Date(); d.setHours(5);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new globalThis.Date(); d = set(d, { hours: 5 });`,
              },
            ],
          },
        ],
      },

      // Multiple arguments with setFullYear (takes only first argument for now)
      // Future enhancement: Handle additional arguments (month, date)
      {
        code: `let d = new Date(); d.setFullYear(2024, 5, 15);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date(); d = set(d, { year: 2024 });`,
              },
            ],
          },
        ],
      },
    ],
  });
});

test("no-date-mutation: simple field updates", () => {
  runOnBoth("no-date-mutation", rule, {
    valid: [],
    invalid: [
      // Simple field updates → set()
      {
        code: `let d = new Date(); d.setHours(14);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date(); d = set(d, { hours: 14 });`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setMinutes(30);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date(); d = set(d, { minutes: 30 });`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setSeconds(45);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date(); d = set(d, { seconds: 45 });`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setMilliseconds(500);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date(); d = set(d, { milliseconds: 500 });`,
              },
            ],
          },
        ],
      },
      {
        code: `const d = new Date(); d.setFullYear(2024);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: { reason: '"d" cannot be reassigned' },
            suggestions: [],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setMonth(5);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date(); d = set(d, { month: 5 });`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setDate(15);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date(); d = set(d, { date: 15 });`,
              },
            ],
          },
        ],
      },

      // UTC variants
      {
        code: `let d = new Date(); d.setUTCFullYear(2024);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { tz } from '@date-fns/tz';\nimport { set } from 'date-fns';\nlet d = new Date(); d = set(d, { year: 2024 }, { in: tz('UTC') });`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setUTCMonth(5);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { tz } from '@date-fns/tz';\nimport { set } from 'date-fns';\nlet d = new Date(); d = set(d, { month: 5 }, { in: tz('UTC') });`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setUTCDate(15);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { tz } from '@date-fns/tz';\nimport { set } from 'date-fns';\nlet d = new Date(); d = set(d, { date: 15 }, { in: tz('UTC') });`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setUTCHours(14);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { tz } from '@date-fns/tz';\nimport { set } from 'date-fns';\nlet d = new Date(); d = set(d, { hours: 14 }, { in: tz('UTC') });`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setUTCMinutes(30);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { tz } from '@date-fns/tz';\nimport { set } from 'date-fns';\nlet d = new Date(); d = set(d, { minutes: 30 }, { in: tz('UTC') });`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setUTCSeconds(45);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { tz } from '@date-fns/tz';\nimport { set } from 'date-fns';\nlet d = new Date(); d = set(d, { seconds: 45 }, { in: tz('UTC') });`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setUTCMilliseconds(500);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { tz } from '@date-fns/tz';\nimport { set } from 'date-fns';\nlet d = new Date(); d = set(d, { milliseconds: 500 }, { in: tz('UTC') });`,
              },
            ],
          },
        ],
      },

      // Midnight zeroing → startOfDay()
      {
        code: `let d = new Date(); d.setHours(0, 0, 0, 0);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { startOfDay } from 'date-fns';\nlet d = new Date(); d = startOfDay(d);`,
              },
            ],
          },
        ],
      },
      {
        code: `let d = new Date(); d.setUTCHours(0, 0, 0, 0);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { tz } from '@date-fns/tz';\nimport { startOfDay } from 'date-fns';\nlet d = new Date(); d = startOfDay(d, { in: tz('UTC') });`,
              },
            ],
          },
        ],
      },

      // setTime() → toDate()
      {
        code: `let d = new Date(); d.setTime(1609459200000);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { toDate } from 'date-fns';\nlet d = new Date(); d = toDate(1609459200000);`,
              },
            ],
          },
        ],
      },

      // Merging with existing imports
      {
        code: `import { format } from 'date-fns';\nlet d = new Date(); d.setHours(14);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { format, set } from 'date-fns';\nlet d = new Date(); d = set(d, { hours: 14 });`,
              },
            ],
          },
        ],
      },
      {
        code: `import { format } from 'date-fns';\nlet d = new Date(); d.setTime(1000);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { format, toDate } from 'date-fns';\nlet d = new Date(); d = toDate(1000);`,
              },
            ],
          },
        ],
      },
      {
        code: `import { format } from 'date-fns';\nlet d = new Date(); d.setHours(0, 0, 0, 0);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { format, startOfDay } from 'date-fns';\nlet d = new Date(); d = startOfDay(d);`,
              },
            ],
          },
        ],
      },
    ],
  });
});

test("no-date-mutation: arithmetic unit normalization", () => {
  runOnBoth("no-date-mutation", rule, {
    valid: [],
    invalid: [
      // Milliseconds → seconds (1000ms = 1s)
      {
        code: `let d = new Date(); d.setMilliseconds(d.getMilliseconds() + 1000);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addSeconds } from 'date-fns';\nlet d = new Date(); d = addSeconds(d, 1);`,
              },
            ],
          },
        ],
      },

      // Milliseconds → minutes (60000ms = 1min)
      {
        code: `let d = new Date(); d.setMilliseconds(d.getMilliseconds() + 60000);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addMinutes } from 'date-fns';\nlet d = new Date(); d = addMinutes(d, 1);`,
              },
            ],
          },
        ],
      },

      // Milliseconds → hours (3600000ms = 1hr)
      {
        code: `let d = new Date(); d.setMilliseconds(d.getMilliseconds() + 3600000);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addHours } from 'date-fns';\nlet d = new Date(); d = addHours(d, 1);`,
              },
            ],
          },
        ],
      },

      // Seconds → minutes (60s = 1min)
      {
        code: `let d = new Date(); d.setSeconds(d.getSeconds() + 60);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addMinutes } from 'date-fns';\nlet d = new Date(); d = addMinutes(d, 1);`,
              },
            ],
          },
        ],
      },

      // Seconds → hours (3600s = 1hr)
      {
        code: `let d = new Date(); d.setSeconds(d.getSeconds() + 3600);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addHours } from 'date-fns';\nlet d = new Date(); d = addHours(d, 1);`,
              },
            ],
          },
        ],
      },

      // Minutes → hours (60min = 1hr)
      {
        code: `let d = new Date(); d.setMinutes(d.getMinutes() + 60);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addHours } from 'date-fns';\nlet d = new Date(); d = addHours(d, 1);`,
              },
            ],
          },
        ],
      },

      // Hours → days (24hr = 1day)
      {
        code: `let d = new Date(); d.setHours(d.getHours() + 24);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addDays } from 'date-fns';\nlet d = new Date(); d = addDays(d, 1);`,
              },
            ],
          },
        ],
      },

      // Hours → days (48hr = 2days)
      {
        code: `let d = new Date(); d.setHours(d.getHours() + 48);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addDays } from 'date-fns';\nlet d = new Date(); d = addDays(d, 2);`,
              },
            ],
          },
        ],
      },

      // Days → weeks (7 days = 1 week)
      {
        code: `let d = new Date(); d.setDate(d.getDate() + 7);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addWeeks } from 'date-fns';\nlet d = new Date(); d = addWeeks(d, 1);`,
              },
            ],
          },
        ],
      },

      // Days → weeks (14 days = 2 weeks)
      {
        code: `let d = new Date(); d.setDate(d.getDate() + 14);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addWeeks } from 'date-fns';\nlet d = new Date(); d = addWeeks(d, 2);`,
              },
            ],
          },
        ],
      },

      // Months → quarters (3 months = 1 quarter)
      {
        code: `let d = new Date(); d.setMonth(d.getMonth() + 3);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addQuarters } from 'date-fns';\nlet d = new Date(); d = addQuarters(d, 1);`,
              },
            ],
          },
        ],
      },

      // Months → quarters (6 months = 2 quarters)
      {
        code: `let d = new Date(); d.setMonth(d.getMonth() + 6);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addQuarters } from 'date-fns';\nlet d = new Date(); d = addQuarters(d, 2);`,
              },
            ],
          },
        ],
      },

      // Months → years (12 months = 1 year)
      {
        code: `let d = new Date(); d.setMonth(d.getMonth() + 12);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addYears } from 'date-fns';\nlet d = new Date(); d = addYears(d, 1);`,
              },
            ],
          },
        ],
      },

      // Months → years (24 months = 2 years)
      {
        code: `let d = new Date(); d.setMonth(d.getMonth() + 24);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addYears } from 'date-fns';\nlet d = new Date(); d = addYears(d, 2);`,
              },
            ],
          },
        ],
      },

      // Subtraction: days → weeks
      {
        code: `let d = new Date(); d.setDate(d.getDate() - 7);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { subWeeks } from 'date-fns';\nlet d = new Date(); d = subWeeks(d, 1);`,
              },
            ],
          },
        ],
      },

      // Subtraction: hours
      {
        code: `let d = new Date(); d.setHours(d.getHours() - 1);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { subHours } from 'date-fns';\nlet d = new Date(); d = subHours(d, 1);`,
              },
            ],
          },
        ],
      },

      // Subtraction: months → years
      {
        code: `let d = new Date(); d.setMonth(d.getMonth() - 12);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { subYears } from 'date-fns';\nlet d = new Date(); d = subYears(d, 1);`,
              },
            ],
          },
        ],
      },

      // UTC variants: setUTCHours with arithmetic
      {
        code: `let d = new Date(); d.setUTCHours(d.getUTCHours() + 1);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addHours } from 'date-fns';\nimport { tz } from '@date-fns/tz';\nlet d = new Date(); d = addHours(d, 1, { in: tz('UTC') });`,
              },
            ],
          },
        ],
      },

      // UTC variants: days → weeks
      {
        code: `let d = new Date(); d.setUTCDate(d.getUTCDate() + 7);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addWeeks } from 'date-fns';\nimport { tz } from '@date-fns/tz';\nlet d = new Date(); d = addWeeks(d, 1, { in: tz('UTC') });`,
              },
            ],
          },
        ],
      },

      // Non-exact multiples stay as base unit (e.g., 5 hours stays as addHours)
      {
        code: `let d = new Date(); d.setHours(d.getHours() + 5);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addHours } from 'date-fns';\nlet d = new Date(); d = addHours(d, 5);`,
              },
            ],
          },
        ],
      },

      // Non-exact multiples: 10 days (not a week multiple)
      {
        code: `let d = new Date(); d.setDate(d.getDate() + 10);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addDays } from 'date-fns';\nlet d = new Date(); d = addDays(d, 10);`,
              },
            ],
          },
        ],
      },

      // Multiple conversions: prefer largest unit (e.g., 7200000ms = 2hr not 120min)
      {
        code: `let d = new Date(); d.setMilliseconds(d.getMilliseconds() + 7200000);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addHours } from 'date-fns';\nlet d = new Date(); d = addHours(d, 2);`,
              },
            ],
          },
        ],
      },
    ],
  });
});

test("no-date-mutation: consecutive setters", () => {
  runOnBoth("no-date-mutation", rule, {
    valid: [],
    invalid: [
      // Basic consecutive setters - should merge into one set() call
      {
        code: `let d = new Date();\nd.setHours(14);\nd.setMinutes(30);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date();\nd = set(d, { hours: 14, minutes: 30 });`,
              },
            ],
          },
          { messageId: "mutatingDate" },
        ],
      },

      // Three consecutive setters
      {
        code: `let d = new Date();\nd.setFullYear(2024);\nd.setMonth(5);\nd.setDate(15);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date();\nd = set(d, { year: 2024, month: 5, date: 15 });`,
              },
            ],
          },
          { messageId: "mutatingDate" },
          { messageId: "mutatingDate" },
        ],
      },

      // UTC consecutive setters
      {
        code: `let d = new Date();\nd.setUTCHours(14);\nd.setUTCMinutes(30);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nimport { tz } from '@date-fns/tz';\nlet d = new Date();\nd = set(d, { hours: 14, minutes: 30 }, { in: tz('UTC') });`,
              },
            ],
          },
          { messageId: "mutatingDate" },
        ],
      },

      // Different variables - should NOT merge (one suggestion each)
      {
        code: `let d1 = new Date();\nlet d2 = new Date();\nd1.setHours(14);\nd2.setMinutes(30);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d1 = new Date();\nlet d2 = new Date();\nd1 = set(d1, { hours: 14 });\nd2.setMinutes(30);`,
              },
            ],
          },
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d1 = new Date();\nlet d2 = new Date();\nd1.setHours(14);\nd2 = set(d2, { minutes: 30 });`,
              },
            ],
          },
        ],
      },
    ],
  });
});

test("no-date-mutation: side effects with temp variables", () => {
  runOnBoth("no-date-mutation", rule, {
    valid: [],
    invalid: [
      // Side effect in single setter - needs temp variable
      {
        code: `let d = new Date(); d.setHours(getSomeValue());`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date(); const __dateFix1 = getSomeValue(); d = set(d, { hours: __dateFix1 });`,
              },
            ],
          },
        ],
      },

      // Side effects in consecutive setters - needs multiple temps
      {
        code: `let d = new Date();\nd.setHours(getHours());\nd.setMinutes(getMinutes());`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date();\nconst __dateFix1 = getHours();\nconst __dateFix2 = getMinutes();\nd = set(d, { hours: __dateFix1, minutes: __dateFix2 });`,
              },
            ],
          },
          { messageId: "mutatingDate" },
        ],
      },

      // Math.* calls are pure - no temp needed
      {
        code: `let d = new Date(); d.setHours(Math.floor(14.5));`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date(); d = set(d, { hours: Math.floor(14.5) });`,
              },
            ],
          },
        ],
      },

      // Mixed: literal, Math.*, and side effect
      {
        code: `let d = new Date();\nd.setHours(14);\nd.setMinutes(Math.ceil(30.2));\nd.setSeconds(getSeconds());`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date();\nconst __dateFix1 = getSeconds();\nd = set(d, { hours: 14, minutes: Math.ceil(30.2), seconds: __dateFix1 });`,
              },
            ],
          },
          { messageId: "mutatingDate" },
          { messageId: "mutatingDate" },
        ],
      },

      // Multiple side effects in non-consecutive setters (not merged)
      // Temp vars are numbered across the file: __dateFix1, __dateFix2
      {
        code: `let d = new Date();\nd.setHours(getHours());\nconst x = 1;\nd.setMinutes(getMinutes());`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date();\nconst __dateFix1 = getHours(); d = set(d, { hours: __dateFix1 });\nconst x = 1;\nd.setMinutes(getMinutes());`,
              },
            ],
          },
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date();\nd.setHours(getHours());\nconst x = 1;\nconst __dateFix2 = getMinutes(); d = set(d, { minutes: __dateFix2 });`,
              },
            ],
          },
        ],
      },
    ],
  });
});

test("no-date-mutation: UTC/local mismatch detection", () => {
  runOnBoth("no-date-mutation", rule, {
    valid: [],
    invalid: [
      // UTC setter with local getter - unclear intent
      {
        code: `let d = new Date(); d.setUTCHours(d.getHours() + 1);`,
        errors: [
          {
            messageId: "mutatingDateMismatch",
            data: {
              reason: "UTC setter with local getter - intent unclear",
            },
            suggestions: [
              {
                messageId: "suggestUTCIntent",
                output: `import { addHours, tz } from '@date-fns/tz';\nlet d = new Date(); d = addHours(d, 1, { in: tz('UTC') });`,
              },
              {
                messageId: "suggestLocalIntent",
                output: `import { addHours } from 'date-fns';\nlet d = new Date(); d = addHours(d, 1);`,
              },
            ],
          },
        ],
      },
      // Mismatch on a const binding - neither suggestion would be valid code
      {
        code: `const d = new Date(); d.setUTCHours(d.getHours() + 1);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: { reason: '"d" cannot be reassigned' },
            suggestions: [],
          },
        ],
      },
    ],
  });
});

test("no-date-mutation: aliasing detection", () => {
  runOnBoth("no-date-mutation", rule, {
    valid: [],
    invalid: [
      // Alias created but not used after mutation - not an alias report, but d is const
      {
        code: `const d = new Date(); const alias = d; d.setHours(5); return;`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: { reason: '"d" cannot be reassigned' },
            suggestions: [],
          },
        ],
      },
      // Alias used before mutation (rewrite suggested)
      {
        code: `let d = new Date(); const alias = d; console.log(alias); d.setHours(5);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d = new Date(); const alias = d; console.log(alias); d = set(d, { hours: 5 });`,
              },
            ],
          },
        ],
      },
      // Different variables (not aliases) - rewrite suggested
      {
        code: `let d1 = new Date(); let d2 = new Date(); d1.setHours(5); console.log(d2);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet d1 = new Date(); let d2 = new Date(); d1 = set(d1, { hours: 5 }); console.log(d2);`,
              },
            ],
          },
        ],
      },
      // Alias read after mutation - unsafe to convert
      {
        code: `const d = new Date(); const alias = d; d.setHours(5); console.log(alias);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: {
              reason:
                'alias "alias" is read after mutation - changing to immutable would alter behavior',
            },
          },
        ],
      },
      // Multiple aliases, one read after mutation
      {
        code: `let d = new Date(); const a1 = d; const a2 = d; d.setHours(5); console.log(a1);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: {
              reason:
                'alias "a1" is read after mutation - changing to immutable would alter behavior',
            },
          },
        ],
      },
      // Alias passed to function after mutation
      {
        code: `let d = new Date(); const alias = d; d.setHours(5); fn(alias);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: {
              reason:
                'alias "alias" is read after mutation - changing to immutable would alter behavior',
            },
          },
        ],
      },
      // Conditional read after mutation
      {
        code: `let d = new Date(); const alias = d; d.setHours(5); if (cond) { console.log(alias); }`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: {
              reason:
                'alias "alias" is read after mutation - changing to immutable would alter behavior',
            },
          },
        ],
      },
    ],
  });
});

test("no-date-mutation: rewrites are suggestions, never autofixes", () => {
  runOnBoth("no-date-mutation", rule, {
    valid: [],
    invalid: [
      // Parameter - the caller's Date is the one being mutated
      {
        code: `function truncate(date: Date): void {\n  date.setHours(0, 0, 0, 0);\n}`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { startOfDay } from 'date-fns';\nfunction truncate(date: Date): void {\n  date = startOfDay(date);\n}`,
              },
            ],
          },
        ],
        typeAwareOnly: true,
      },
      // Another object holds the same Date
      {
        code: `let start = new Date(2024, 0, 1, 15, 30);\nconst holder = { at: start };\nstart.setHours(0, 0, 0, 0);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { startOfDay } from 'date-fns';\nlet start = new Date(2024, 0, 1, 15, 30);\nconst holder = { at: start };\nstart = startOfDay(start);`,
              },
            ],
          },
        ],
      },
      // Property receiver - the Date passed to the constructor is mutated
      {
        code: `class Slot {\n  at: Date;\n  constructor(at: Date) {\n    this.at = at;\n  }\n  truncate(): void {\n    this.at.setHours(0, 0, 0, 0);\n  }\n}`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { startOfDay } from 'date-fns';\nclass Slot {\n  at: Date;\n  constructor(at: Date) {\n    this.at = at;\n  }\n  truncate(): void {\n    this.at = startOfDay(this.at);\n  }\n}`,
              },
            ],
          },
        ],
        typeAwareOnly: true,
      },
      // const binding - reassigning it would throw
      {
        code: `const fixed = new Date(2024, 0, 1, 15, 30);\nfixed.setHours(0, 0, 0, 0);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: { reason: '"fixed" cannot be reassigned' },
            suggestions: [],
          },
        ],
      },
      // Receiver that cannot be assigned to
      {
        code: `export const ms = new Date(2024, 0, 1, 15, 30).setHours(0, 0, 0, 0);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: { reason: "the receiver is not a variable or property" },
            suggestions: [],
          },
        ],
      },
      {
        code: `export const ms: number = new Date(2024, 0, 1, 15, 30).setHours(0, 0, 0, 0);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: { reason: "the receiver is not a variable or property" },
            suggestions: [],
          },
        ],
      },
      {
        code: `declare const slot: { at: Date } | undefined;\nslot?.at.setHours(0, 0, 0, 0);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: { reason: "the receiver is not a variable or property" },
            suggestions: [],
          },
        ],
        typeAwareOnly: true,
      },
      // Return value of the setter is used - it is a number, not a Date
      {
        code: `let stamp = new Date(2024, 0, 1, 15, 30);\nconst ms = stamp.setHours(0, 0, 0, 0);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: {
              reason:
                "the call is not a statement of its own, and the rewrite would turn its value from a number into a Date",
            },
            suggestions: [],
          },
        ],
      },
      {
        code: `let stamp = new Date(2024, 0, 1, 15, 30);\nconst truncate = () => stamp.setHours(0, 0, 0, 0);`,
        errors: [
          {
            messageId: "mutatingDateUnsafe",
            data: {
              reason:
                "the call is not a statement of its own, and the rewrite would turn its value from a number into a Date",
            },
            suggestions: [],
          },
        ],
      },
      // Return value discarded by a for-loop update
      {
        code: `for (let d = new Date(2024, 0, 1); d.getDate() < 8; d.setDate(d.getDate() + 1)) {}`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addDays } from 'date-fns';\nfor (let d = new Date(2024, 0, 1); d.getDate() < 8; d = addDays(d, 1)) {}`,
              },
            ],
          },
        ],
      },
      // DST change - setHours() sets the local hour, addHours() adds elapsed time
      {
        code: `let clock = new Date(2024, 9, 27, 2, 30);\nclock.setHours(clock.getHours() + 1);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { addHours } from 'date-fns';\nlet clock = new Date(2024, 9, 27, 2, 30);\nclock = addHours(clock, 1);`,
              },
            ],
          },
        ],
      },
      // Month end - setMonth() overflows into March, set() clamps to February 29
      {
        code: `let due = new Date(2024, 0, 31);\ndue.setMonth(1);`,
        errors: [
          {
            messageId: "mutatingDate",
            suggestions: [
              {
                messageId: "suggestImmutable",
                output: `import { set } from 'date-fns';\nlet due = new Date(2024, 0, 31);\ndue = set(due, { month: 1 });`,
              },
            ],
          },
        ],
      },
    ],
  });
});
