import axios from 'axios'

const TOKEN_KEY = 'rideopsAdminToken'

axios.interceptors.request.use(config => {
    if (config.url?.includes('/api/admin/')) {
        const token = sessionStorage.getItem(TOKEN_KEY)
        if (token) config.headers.Authorization = `Bearer ${token}`
        if (!['get', 'head', 'options'].includes(config.method?.toLowerCase())) {
            config.headers['X-Admin-CSRF'] = '1'
        }
    }
    return config
})

export function storeAdminToken(token) {
    sessionStorage.setItem(TOKEN_KEY, token)
}

export function clearAdminToken() {
    sessionStorage.removeItem(TOKEN_KEY)
}
