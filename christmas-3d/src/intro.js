// The two "just for fun" pages that come before the tree:
//   1. a question with Yes / No  (every "No" makes "Yes" bigger, until it covers the screen)
//   2. a little dialogue with a Proceed button that starts the tree

const NO_LABELS = ['No', 'Sure ka ba dyan?', 'Kulet', 'Yes ang sagot', 'Huwag kang makulit', 'Yes na lang!']
const COVER_AFTER = NO_LABELS.length // the 5th "No" click makes Yes cover the screen

const DIALOGUE =
  "HAHAHA I knew you'd say yes 💖\n" +
  'I made a tiny Christmas surprise just for you.\n' +
  'Ready to see it?'

const TYPE_DELAY_MS = 40
const TREE_START_DELAY_MS = 500

export const initIntro = ({ onAccept, onProceed } = {}) => {
  const byId = (id) => document.getElementById(id)
  const screens = {
    question: byId('questionScreen'),
    dialogue: byId('dialogueScreen'),
    tree: byId('treeScreen')
  }
  const yesBtn = byId('yesBtn')
  const noBtn = byId('noBtn')
  const proceedBtn = byId('proceedBtn')
  const bubble = byId('bubble')
  const dialogueText = byId('dialogueText')
  const dialogueFull = byId('dialogueFull')
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const showScreen = (name) => {
    Object.entries(screens).forEach(([key, element]) => {
      const active = key === name
      element.classList.toggle('is-active', active)
      element.toggleAttribute('inert', !active)
    })
  }

  /* ---------------------------- falling snowflakes ------------------------- */
  document.querySelectorAll('.flakes').forEach((container) => {
    for (let index = 0; index < 16; index += 1) {
      const flake = document.createElement('span')
      flake.className = 'flake'
      flake.textContent = '❄'
      flake.style.setProperty('--x', `${Math.random() * 100}%`)
      flake.style.setProperty('--size', `${12 + Math.random() * 16}px`)
      flake.style.setProperty('--dur', `${9 + Math.random() * 9}s`)
      flake.style.setProperty('--delay', `${-Math.random() * 18}s`)
      flake.style.setProperty('--drift', `${-40 + Math.random() * 80}px`)
      container.appendChild(flake)
    }
  })

  /* ----------------- hide the gifs if the files are missing ---------------- */
  document.querySelectorAll('img.capoo').forEach((image) => {
    const hide = () => { image.hidden = true }
    image.addEventListener('error', hide)
    if (image.complete && image.naturalWidth === 0) hide()
  })

  /* ------------------------ page 1: Yes grows, No nags ---------------------- */
  let noClicks = 0

  // Scale needed for the Yes button to reach every edge of the screen.
  const coverScale = () => {
    const rect = yesBtn.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2 // the centre never moves when scaling
    const centerY = rect.top + rect.height / 2
    const scaleX = (2 * Math.max(centerX, window.innerWidth - centerX)) / yesBtn.offsetWidth
    const scaleY = (2 * Math.max(centerY, window.innerHeight - centerY)) / yesBtn.offsetHeight
    return Math.max(scaleX, scaleY) * 1.08
  }

  const applyYesScale = () => {
    const progress = noClicks / COVER_AFTER
    const scale = 1 + (coverScale() - 1) * progress * progress
    yesBtn.style.transform = `scale(${scale})`
  }

  noBtn.addEventListener('click', () => {
    noClicks += 1

    if (noClicks >= COVER_AFTER) {
      yesBtn.classList.add('is-cover')
      noBtn.classList.add('is-gone')
    } else {
      noBtn.textContent = NO_LABELS[noClicks]
    }
    applyYesScale()

    noBtn.classList.remove('shake')
    void noBtn.offsetWidth // restart the animation
    noBtn.classList.add('shake')
  })

  window.addEventListener('resize', () => {
    if (noClicks > 0) applyYesScale()
  })

  yesBtn.addEventListener('click', () => {
    onAccept?.() // a click is allowed to start the music
    showScreen('dialogue')
    setTimeout(startTyping, 500)
  })

  /* ----------------------- page 2: dialogue + Proceed ---------------------- */
  dialogueFull.textContent = DIALOGUE.replace(/\n/g, ' ')
  let typingTimer = null

  const finishTyping = () => {
    clearInterval(typingTimer)
    typingTimer = null
    dialogueText.textContent = DIALOGUE
    proceedBtn.classList.add('is-shown')
    proceedBtn.focus({ preventScroll: true })
  }

  function startTyping () {
    if (reduceMotion) {
      finishTyping()
      return
    }
    const characters = Array.from(DIALOGUE) // keeps emoji in one piece
    let typed = 0
    typingTimer = setInterval(() => {
      typed += 1
      dialogueText.textContent = characters.slice(0, typed).join('')
      if (typed >= characters.length) finishTyping()
    }, TYPE_DELAY_MS)
  }

  // Click the speech bubble to skip the typing.
  bubble.addEventListener('click', () => {
    if (typingTimer) finishTyping()
  })

  proceedBtn.addEventListener('click', () => {
    proceedBtn.disabled = true
    showScreen('tree')
    setTimeout(() => onProceed?.(), TREE_START_DELAY_MS)
  })
}