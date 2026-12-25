import type { Api } from '../preload/index'
declare global { interface Window { diorama: Api } }
export const api = window.diorama
export const act = api.act
export const isCheck = new URLSearchParams(location.search).has('check')
/** In a page saved for others there is no app behind the window. */
export const isShared = location.protocol !== 'diorama:'
export const calm = () => isCheck || matchMedia('(prefers-reduced-motion: reduce)').matches
