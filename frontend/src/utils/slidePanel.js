import gsap from 'gsap'

// FIX: Tailwind v4's `translate-y-full` sets the CSS `translate` property.
// GSAP only writes `transform`, so the panel stayed off-screen and never opened.
// Clearing `translate` lets the slide animation show the sheet.
export function slidePanel(element, open) {
    if (!element) return
    element.style.translate = 'none'
    gsap.to(element, {
        transform: open ? 'translateY(0)' : 'translateY(100%)',
        duration: 0.4
    })
}
