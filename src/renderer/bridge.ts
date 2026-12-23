import type { Api } from '../preload/index'
declare global { interface Window { diorama: Api } }
export const api = window.diorama
export const act = api.act
export const isCheck = new URLSearchParams(location.search).has('check')
export const calm = () => isCheck || matchMedia('(prefers-reduced-motion: reduce)').matches
