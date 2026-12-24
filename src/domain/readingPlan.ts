// Month or year a book is planned for.
// Pure functions: no dependency on React or on the database.

/**
 * Checks a month.
 * In: any value. Out: true for 'YYYY-MM', from 1900 to 2100. Effects: none.
 */
export function isMonth(value: unknown): value is string {
  return typeof value === 'string' && /^(19\d\d|20\d\d|2100)-(0[1-9]|1[0-2])$/.test(value)
}

/**
 * Checks what a book can be planned for.
 * In: any value. Out: true for a month or a year 'YYYY', from 1900 to 2100.
 * Effects: none.
 */
export function isPlan(value: unknown): value is string {
  return isMonth(value) || (typeof value === 'string' && /^(19\d\d|20\d\d|2100)$/.test(value))
}
