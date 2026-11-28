const cards = [...document.querySelectorAll('.widget')]
const search = document.querySelector('#widget-search')
const category = document.querySelector('#widget-category')
const count = document.querySelector('#widget-count')
const empty = document.querySelector('#empty-results')
const reset = document.querySelector('#reset-filters')
const hover = matchMedia('(hover: hover) and (pointer: fine)')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let active = null
let attempt = 0

function stop() {
  if (!active) return
  const { button, video } = active
  active = null
  button.classList.remove('is-playing')
  button.setAttribute('aria-pressed', 'false')
  video.pause()
  if (video.readyState > 0) video.currentTime = 0
}

async function play(preview) {
  if (active === preview) return
  stop()
  active = preview
  const request = ++attempt
  const { button, video } = preview
  button.setAttribute('aria-pressed', 'true')
  video.src ||= video.dataset.src
  video.muted = true
  try {
    await video.play()
    if (active === preview && request === attempt) button.classList.add('is-playing')
  } catch {
    if (active !== preview || request !== attempt) return
    stop()
    video.removeAttribute('src')
    video.load()
  }
}

const normalize = (value) => value.toLocaleLowerCase(document.documentElement.lang).replaceAll('ё', 'е')
const index = cards.map((card) => ({
  card,
  text: normalize(card.querySelector('.widget-text').textContent + ' ' + card.dataset.key),
}))
function filter() {
  const query = normalize(search.value.trim()).split(/\s+/)
  const selected = category.value
  let amount = 0
  for (const { card, text } of index) {
    card.hidden = (selected !== '' && card.dataset.category !== selected) ||
      !query.every((word) => text.includes(word))
    if (!card.hidden) amount++
  }
  if (active?.card.hidden) stop()
  count.value = String(amount)
  empty.hidden = amount !== 0
  reset.disabled = search.value === '' && !selected
}

const observer = new IntersectionObserver((entries) => {
  if (entries.some(({ target, isIntersecting }) => target === active?.button && !isIntersecting)) stop()
})
for (const card of cards) {
  const button = card.querySelector('button')
  const video = card.querySelector('video')
  const preview = { card, button, video }
  button.disabled = false
  button.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse' && hover.matches && !reducedMotion.matches) void play(preview)
  })
  button.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse' && hover.matches && active === preview) stop()
  })
  button.addEventListener('click', () => {
    if (active === preview) stop()
    else void play(preview)
  })
  button.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && active === preview) stop()
  })
  button.addEventListener('blur', () => { if (active === preview) stop() })
  observer.observe(button)
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stop() })
reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) stop() })
search.addEventListener('input', filter)
category.addEventListener('change', filter)
reset.addEventListener('click', () => {
  search.value = ''
  category.value = ''
  filter()
  search.focus()
})
document.querySelector('.filters').hidden = false
