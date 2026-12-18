# no-date-constructor-string

Disallow string-based Date construction and parsing. Use date-fns functions instead.

🔧 Fixable
💡 Provides suggestions

## Type information

Uses TypeScript type information when typescript-eslint's parser services are available (catches `string | number` and similar unions). Under oxlint or ESLint without the TS parser, falls back to AST: string literals, template literals, string concatenation, and in-file string declarations. May miss type-aliased cases but never produces false positives.

## Rule Details

This rule disallows using strings with the Date constructor and Date.parse(). These native JavaScript functions are hard to read and historically inconsistent across different environments and browsers. Using date-fns functions like `parseISO()` and `parse()` makes intent explicit and provides consistent behavior.

### Incorrect

```js
/*eslint date-fns/no-date-constructor-string: "error"*/

// String literals with Date constructor
const d1 = new Date("2024-10-11T00:00:00Z");
const d2 = new Date("10/11/2024");

// Date.parse with strings  
const timestamp = Date.parse("2024-01-01");
const parsed = Date.parse(dateString);

// Variables containing strings
declare const someString: string;
const d3 = new Date(someString);

// globalThis.Date patterns
const d4 = new globalThis.Date("2024-01-01");
```

### Correct

```js
/*eslint date-fns/no-date-constructor-string: "error"*/

import { parseISO, parse } from 'date-fns';

// Use parseISO for ISO strings
const d1 = parseISO("2024-10-11T00:00:00Z");

// Use parse for custom formats
const d2 = parse("10/11/2024", "MM/dd/yyyy", new Date());

// Non-string Date constructor usage
const now = new Date();
const epoch = new Date(0);
const components = new Date(2024, 0, 1);

// Unknown/any variables (not detected as strings)
declare const unknownValue: unknown;
const d3 = new Date(unknownValue as any);
```

## Autofix and Suggestions

This rule autofixes only where the replacement gives the same value in every time zone:

- For date-time literals in the ECMAScript date-time string format (`YYYY-MM-DDTHH:mm`, optionally `:ss` and `.sss`, optionally `Z` or `±HH:mm`): automatically fixes `new Date(literal)` to `parseISO(literal)` and `Date.parse(literal)` to `parseISO(literal).getTime()`, which keeps the number, and adds the import. With an offset both read the same instant; without one both read local time.
- For other string literals that parseISO can handle: provides suggestions instead, because the value can change.
  - Date-only strings (`YYYY`, `YYYY-MM`, `YYYY-MM-DD`) are UTC midnight for `new Date` and `Date.parse` but local midnight for `parseISO`. The first suggestion keeps the instant, for example `parseISO("2024-01-01T00:00:00Z")` for `new Date("2024-01")`; the second keeps the literal and reads it as local time.
  - Other forms, such as `20240101`, `2024-W01-1` or `2024-01-01T10Z`, are outside the ECMAScript format, so `new Date` may give Invalid Date or an engine-specific value. The suggestion is `parseISO(literal)`.
  - `T24:00`, and fractional seconds in the first minute of 1970-01-01 (where `parseISO` can be a millisecond off), also get suggestions.
- For non-ISO string literals and string variables: provides suggestions for both `parseISO(value)` and `parse(value, format, referenceDate)`
- Every `Date.parse` suggestion ends in `.getTime()`, so the result stays a number.

## Options

```js
{
  "date-fns/no-date-constructor-string": ["error", {
    "formatPlaceholder": "yyyy-MM-dd",
    "refDateExpression": "new Date()"
  }]
}
```

- `formatPlaceholder`: Format token string to show in `parse(...)` suggestions. Default: `'yyyy-MM-dd'`
- `refDateExpression`: Expression to use as the reference date in `parse(...)` suggestions. Default: `new Date()`

## When Not To Use It

You might want to disable this rule when legacy fallbacks are needed or if your project uses a different date library instead of date-fns.

## Related Rules

- [no-bare-date-call](./no-bare-date-call.md) - Disallows calling Date() without new
- [require-isvalid-after-parse](./require-isvalid-after-parse.md) - Requires validation after parsing

## Version

This rule was introduced in eslint-plugin-date-fns v1.0.0.
