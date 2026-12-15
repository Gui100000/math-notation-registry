// A value that did not change keeps the provenance it already had, date included: the
// verified_at field says when the value was last checked, not when the tool last ran.
export const withoutDates = (v) => JSON.stringify(v, (k, val) => (k === "verified_at" ? undefined : val));

// True when two field values are equal apart from the verified_at dates inside them.
export const sameValue = (a, b) => withoutDates(a) === withoutDates(b);

// Keep the old value when it is the same as the new one, so the file does not churn.
export const keepIfSame = (oldValue, newValue) => (oldValue !== undefined && sameValue(oldValue, newValue) ? oldValue : newValue);
