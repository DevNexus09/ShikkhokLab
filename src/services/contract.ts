/** Compile-time check: httpApi.ts must export exactly what mockApi.ts exports, with the same types. */
import type * as Http from './httpApi'
import type * as Mock from './mockApi'

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

export const httpApiMatchesMockApi: Same<typeof Http, typeof Mock> = true
