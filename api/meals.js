import request from '@/utils/request'
export const mealHome = () => request({ url: '/app/meals/home', method: 'GET' })
export const mealOptions = () => request({ url: '/app/meals/options', method: 'GET' })
export const mealCommand = data => request({ url: '/app/meals/commands', method: 'POST', data })
export const mealTable = id => request({ url: '/app/meals/tables/' + encodeURIComponent(id), method: 'GET' })
export const mealTables = (favorite, page) => request({ url: '/app/meals/tables', method: 'GET', data: { favorite, page, size: 20 } })
export const mealChoices = (q, page) => request({ url: '/app/meals/choices', method: 'GET', data: { q, page, size: 20 } })
