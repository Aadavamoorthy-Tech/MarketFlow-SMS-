export const SERVER_HOST = import.meta.env.VITE_HOST || 'localhost:8000'
export const PROD = import.meta.env.VITE_PROD === 'true'

export const makeRequest = async(
    path: string,
    method: RequestInit['method'],
    data?: Record<string, unknown>,
    includeAuth: boolean = false
) => {
    const token = localStorage.getItem('token')
    if (includeAuth && !token) return { "detail": { "message": "You are not logged in" } };

    const res = await fetch(`${PROD ? 'https' : 'http'}://${SERVER_HOST}/${path}`, {
        method: method,
        headers: {
            'Content-Type': 'application/json',
            ...(includeAuth && token ? { 'Authorization': token } : {})
        },
        ...(data ? { body: JSON.stringify(data) } : {})
    })

    const r = await res.json()
    return r ?? { "detail": { "message": "Request failed" } }
}


// Returns an error message if the response is an API error, otherwise null.
// Handles both `{ detail: { message } }` and FastAPI validation errors (`{ detail: [...] }`).
export const getErrorMessage = (data: { detail?: unknown }): string | null => {
    const detail = data?.detail
    if (!detail) return null
    if (Array.isArray(detail)) {
        const first = detail[0] as { loc?: unknown[], msg?: string } | undefined
        const field = first?.loc?.at(-1)
        return first?.msg ? `${field ? `${field}: ` : ''}${first.msg}` : 'Invalid input'
    }
    if (typeof detail === 'object' && 'message' in detail) return String(detail.message)
    return typeof detail === 'string' ? detail : 'Request failed'
}


export const getFormData = async (form: HTMLFormElement) => {
    const res: Record<string, string> = {}
    form.querySelectorAll('input').forEach((input) => {
        res[input.name] = input.value
    })
    return res
}


export const showMessage = (message: string, isError?: boolean) => {
    const toast = document.querySelector("#toast")
    if (!toast) return

    toast.innerHTML = message
    if (isError) toast.classList.add("error")
    else toast.classList.remove("error")

    toast.classList.add("show")
    setTimeout(() => {
        toast.classList.remove("show")
    }, 3000)
}


const sumGP = (a: number, n: number) => a * (1 - Math.pow(a, n)) / (1 - a)

export const getBuyPrice = (price: number, n: number) =>
    price * sumGP(1.001, n);

export const getSellPrice = (price: number, n: number) =>
    price * sumGP(1/1.001, n);