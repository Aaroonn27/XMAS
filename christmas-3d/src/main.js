import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { initIntro } from './intro.js'

const canvas = document.getElementById('scene')
const ornamentTip = document.getElementById('ornamentTip')

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Canvas element #scene was not found.')
}

/* -------------------------------------------------------------------------- */
/*  Timeline (seconds) - change these numbers to speed up / slow down / reorder */
/*  base -> tree -> star -> snow -> ribbon -> ornaments (incl. blue) -> gifts   */
/*  (the clock starts when the person clicks "Proceed")                        */
/* -------------------------------------------------------------------------- */
const TIMELINE = {
  base: 0.2,
  tiersStart: 1.0,
  tierStep: 0.25,
  star: 2.9,
  snow: 3.8,
  ribbon: 4.8,
  ribbonDuration: 1.6,
  ornamentsStart: 6.6,
  ornamentStep: 0.04,
  giftsGap: 0.4,
  giftStep: 0.3
}

/* ------------------------------- small helpers ----------------------------- */
const clamp01 = (value) => Math.min(1, Math.max(0, value))

const easeOutBack = (t) => {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

// Seeded random so the tree looks the same on every reload.
const mulberry32 = (seed) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const random = mulberry32(2024)

/* --------------------------- pop-in (reveal) system ------------------------ */
const reveals = []

const addReveal = (object, start, duration = 0.55) => {
  object.visible = false
  object.scale.setScalar(0.0001)
  reveals.push({ object, start, duration, done: false })
  return object
}

const updateReveals = (time) => {
  for (const item of reveals) {
    if (item.done) continue
    const t = (time - item.start) / item.duration
    if (t <= 0) continue

    const { object } = item
    object.visible = true
    const eased = t >= 1 ? 1 : easeOutBack(t)
    object.scale.setScalar(Math.max(eased, 0.0001))
    if (object.userData.spin) {
      object.rotation.y = (1 - clamp01(t)) * Math.PI * 2
    }
    if (t >= 1) item.done = true
  }
}

/* --------------------------------- scene ----------------------------------- */
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x05080a)

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  100
)
camera.position.set(0, 4.4, 13)

const renderer = new THREE.WebGLRenderer({ antialias: false })
const renderWidth = 180
let renderHeight = Math.max(
  1,
  Math.round(renderWidth * window.innerHeight / window.innerWidth)
)
renderer.setSize(renderWidth, renderHeight, false)

scene.add(new THREE.AmbientLight(0xffffff, 1.8))
const keyLight = new THREE.DirectionalLight(0xffffff, 2.8)
keyLight.position.set(5, 8, 6)
scene.add(keyLight)

const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true
controls.dampingFactor = 0.05
controls.target.set(0, 3.0, 0)
controls.minDistance = 7
controls.maxDistance = 22
controls.update()
controls.saveState() // lets the Reset view button go back here

const treeGroup = new THREE.Group()
scene.add(treeGroup)

/* ------------------------------ snowy base --------------------------------- */
const BASE_TOP = 0.16

const snowBase = new THREE.Mesh(
  new THREE.CylinderGeometry(3.0, 3.0, BASE_TOP, 64),
  new THREE.MeshStandardMaterial({ color: 0xf3f5ef, roughness: 0.85 })
)
snowBase.position.y = BASE_TOP / 2
treeGroup.add(snowBase)
addReveal(snowBase, TIMELINE.base, 0.7)

/* ------------------------- bushy, layered tree tiers ----------------------- */
// y0 = where the tier's lower edge starts, R = skirt radius, H = tier height,
// lobes = number of drooping "branch tips" around the skirt.
const tiers = [
  { y0: 0.9, R: 2.45, H: 1.7, lobes: 9, phase: 0.4, lipCount: 6, slopeBlue: 4, color: 0x1f6b3f },
  { y0: 1.7, R: 2.05, H: 1.6, lobes: 8, phase: 1.9, lipCount: 5, slopeBlue: 4, color: 0x257f4a },
  { y0: 2.45, R: 1.7, H: 1.5, lobes: 7, phase: 3.1, lipCount: 4, slopeBlue: 3, color: 0x2d9455 },
  { y0: 3.2, R: 1.35, H: 1.4, lobes: 6, phase: 0.9, lipCount: 3, slopeBlue: 3, color: 0x37a860 },
  { y0: 3.9, R: 1.0, H: 1.3, lobes: 5, phase: 2.4, lipCount: 3, slopeBlue: 2, color: 0x42bb6c },
  { y0: 4.55, R: 0.65, H: 1.2, lobes: 4, phase: 4.0, lipCount: 2, slopeBlue: 0, color: 0x50cd79 }
]
const TREE_TIP_Y = tiers[tiers.length - 1].y0 + tiers[tiers.length - 1].H
const DROOP = 0.17

// Outer silhouette of one tier as [radius fraction, height fraction].
const outerProfile = [
  [1, 0],
  [0.97, 0.1],
  [0.74, 0.38],
  [0.46, 0.66],
  [0.2, 0.88],
  [0, 1]
]
// Full profile also includes the (slightly hollow) underside.
const lathProfile = [[0, 0.16], [0.55, 0.07], ...outerProfile]

const profileRadius = (heightFraction) => {
  const h = clamp01(heightFraction)
  for (let index = 0; index < outerProfile.length - 1; index += 1) {
    const [r1, h1] = outerProfile[index]
    const [r2, h2] = outerProfile[index + 1]
    if (h <= h2) return r1 + (r2 - r1) * ((h - h1) / (h2 - h1 || 1))
  }
  return 0
}

// Turns a smooth cone-ish surface into scalloped, drooping branches.
// Uses only whole-number frequencies of the angle so the seam always matches.
const displaceTier = (tier, angle, radius, y) => {
  const f = Math.min(radius / tier.R, 1.1)
  const lobe = Math.pow(0.5 + 0.5 * Math.cos(angle * tier.lobes + tier.phase), 1.8)
  const heightPhase = (y / tier.H) * 5
  const wobble =
    0.5 * Math.sin(angle * 13 + tier.phase * 2 + heightPhase) +
    0.5 * Math.sin(angle * 21 + tier.phase + heightPhase * 1.8)
  const radial = 1 + f * (0.22 * lobe - 0.1) + f * 0.05 * wobble
  const drop = f * f * DROOP * tier.H * lobe - f * 0.03 * tier.H * wobble
  return { radius: radius * radial, y: y - drop, lobe }
}

const treeMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.85,
  emissive: 0x0f4a24,
  emissiveIntensity: 0.35,
  side: THREE.DoubleSide
})

const buildTierGeometry = (tier) => {
  const controlPoints = lathProfile.map(
    ([r, h]) => new THREE.Vector2(r * tier.R, h * tier.H)
  )
  const smoothProfile = new THREE.SplineCurve(controlPoints)
    .getPoints(36)
    .map((point) => new THREE.Vector2(Math.max(0, point.x), point.y))

  const geometry = new THREE.LatheGeometry(smoothProfile, 64)
  const position = geometry.attributes.position
  const colors = new Float32Array(position.count * 3)
  const baseColor = new THREE.Color(tier.color)
  const color = new THREE.Color()

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)
    const radius = Math.hypot(x, z)
    const angle = Math.atan2(z, x)

    const moved = displaceTier(tier, angle, radius, y)
    const scale = radius > 1e-6 ? moved.radius / radius : 1
    position.setXYZ(index, x * scale, moved.y, z * scale)

    // Darker underneath, lighter towards the top, brighter on branch tips.
    const shade = (0.6 + 0.55 * clamp01(y / tier.H)) * (0.9 + 0.2 * moved.lobe)
    color.copy(baseColor).multiplyScalar(shade)
    colors[index * 3] = color.r
    colors[index * 3 + 1] = color.g
    colors[index * 3 + 2] = color.b
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

const trunk = new THREE.Mesh(
  new THREE.CylinderGeometry(0.28, 0.38, 1.1, 14),
  new THREE.MeshStandardMaterial({ color: 0x8a5530, roughness: 0.9 })
)
trunk.position.y = BASE_TOP + 0.55
treeGroup.add(trunk)
addReveal(trunk, TIMELINE.tiersStart - 0.1, 0.5)

tiers.forEach((tier, index) => {
  const mesh = new THREE.Mesh(buildTierGeometry(tier), treeMaterial)
  mesh.position.y = tier.y0
  treeGroup.add(mesh)
  addReveal(mesh, TIMELINE.tiersStart + index * TIMELINE.tierStep, 0.6)
})

/* ---------------------------------- star ----------------------------------- */
const starShape = new THREE.Shape()
for (let point = 0; point < 10; point += 1) {
  const angle = -Math.PI / 2 + point * Math.PI / 5
  const radius = point % 2 === 0 ? 0.52 : 0.23
  const x = Math.cos(angle) * radius
  const y = Math.sin(angle) * radius
  if (point === 0) starShape.moveTo(x, y)
  else starShape.lineTo(x, y)
}
starShape.closePath()

const starGeometry = new THREE.ExtrudeGeometry(starShape, {
  depth: 0.12,
  bevelEnabled: true,
  bevelThickness: 0.035,
  bevelSize: 0.035,
  bevelSegments: 2
})
starGeometry.translate(0, 0, -0.06)

const star = new THREE.Mesh(
  starGeometry,
  new THREE.MeshStandardMaterial({
    color: 0xffff71,
    emissive: 0xffc928,
    emissiveIntensity: 0.6,
    metalness: 0.15,
    roughness: 0.35
  })
)
star.position.set(0, TREE_TIP_Y + 0.2, 0)
star.userData.spin = true
treeGroup.add(star)
addReveal(star, TIMELINE.star, 0.8)

/* --------------------------------- ribbon ---------------------------------- */
const RIBBON_TUBULAR = 480
const RIBBON_RADIAL = 8

// Roughly follows the tips of the tier skirts, so the ribbon wraps the tree.
const ribbonRadiusAt = (y) => Math.max(0.12, (2.78 - (y - 0.45) * 0.535) * 0.96)

const ribbonPoints = []
for (let step = 0; step <= 240; step += 1) {
  const progress = step / 240
  const angle = progress * Math.PI * 12
  const y = 0.8 + progress * 4.3
  const radius = ribbonRadiusAt(y)
  ribbonPoints.push(new THREE.Vector3(
    Math.cos(angle) * radius,
    y,
    Math.sin(angle) * radius
  ))
}
const ribbon = new THREE.Mesh(
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(ribbonPoints),
    RIBBON_TUBULAR,
    0.075,
    RIBBON_RADIAL,
    false
  ),
  new THREE.MeshStandardMaterial({
    color: 0xffd84a,
    emissive: 0xffa900,
    emissiveIntensity: 0.5,
    metalness: 0.15,
    roughness: 0.4
  })
)
ribbon.visible = false
ribbon.geometry.setDrawRange(0, 0)
treeGroup.add(ribbon)

const updateRibbon = (time) => {
  const t = (time - TIMELINE.ribbon) / TIMELINE.ribbonDuration
  if (t <= 0) return
  ribbon.visible = true
  const segments = Math.floor(clamp01(t) * RIBBON_TUBULAR)
  ribbon.geometry.setDrawRange(0, segments * RIBBON_RADIAL * 6)
}

/* ------------------------------- ornaments --------------------------------- */
const ornamentTypes = {
  blue: { color: 0x2aa8ff, name: 'Blue ornament' },
  red: { color: 0xff253f, name: 'Red ornament' },
  gold: { color: 0xffd52a, name: 'Gold ornament' },
  pink: { color: 0xff63b5, name: 'Pink ornament' }
}
const lipPalette = ['red', 'blue', 'gold', 'pink', 'blue']

const ornamentMaterials = {}
Object.entries(ornamentTypes).forEach(([key, type]) => {
  ornamentMaterials[key] = new THREE.MeshStandardMaterial({
    color: type.color,
    emissive: type.color,
    emissiveIntensity: 0.55,
    metalness: 0.05,
    roughness: 0.35
  })
})
const ornamentGeometries = {
  small: new THREE.SphereGeometry(0.17, 20, 16),
  large: new THREE.SphereGeometry(0.21, 20, 16)
}

const ornamentSpecs = []

tiers.forEach((tier, tierIndex) => {
  // Baubles hanging from the tips of the drooping branches.
  for (let index = 0; index < tier.lipCount; index += 1) {
    const lobeIndex = Math.round(index * tier.lobes / tier.lipCount) % tier.lobes
    const angle = (Math.PI * 2 * lobeIndex - tier.phase) / tier.lobes
    const moved = displaceTier(tier, angle, tier.R * 0.96, tier.H * 0.02)
    ornamentSpecs.push({
      x: Math.cos(angle) * moved.radius,
      y: tier.y0 + moved.y + 0.05,
      z: Math.sin(angle) * moved.radius,
      key: lipPalette[(tierIndex + index) % lipPalette.length],
      size: 'small'
    })
  }

  // Extra big blue balls scattered over the slopes.
  for (let index = 0; index < tier.slopeBlue; index += 1) {
    const angle = (index / tier.slopeBlue) * Math.PI * 2 + tierIndex * 0.9 + random() * 0.4
    const heightFraction = 0.34 + random() * 0.14
    const moved = displaceTier(
      tier,
      angle,
      tier.R * profileRadius(heightFraction),
      heightFraction * tier.H
    )
    const radius = moved.radius * 1.05 + 0.05
    ornamentSpecs.push({
      x: Math.cos(angle) * radius,
      y: tier.y0 + moved.y,
      z: Math.sin(angle) * radius,
      key: 'blue',
      size: 'large'
    })
  }
})

// Pop in from the bottom of the tree to the top.
ornamentSpecs.sort((a, b) => a.y - b.y)

const ornaments = ornamentSpecs.map((spec, index) => {
  const ornament = new THREE.Mesh(
    ornamentGeometries[spec.size],
    ornamentMaterials[spec.key]
  )
  ornament.userData.tooltip = ornamentTypes[spec.key].name
  ornament.position.set(spec.x, spec.y, spec.z)
  treeGroup.add(ornament)
  addReveal(ornament, TIMELINE.ornamentsStart + index * TIMELINE.ornamentStep, 0.4)
  return ornament
})

/* ---------------------------------- gifts ---------------------------------- */
const giftDefinitions = [
  { angle: 0.35, distance: 2.3, width: 0.78, height: 0.68, depth: 0.72, color: 0xef344d, ribbon: 0xffe27a },
  { angle: 1.15, distance: 2.35, width: 0.7, height: 0.6, depth: 0.66, color: 0x258fd0, ribbon: 0xffffff },
  { angle: 2.0, distance: 2.3, width: 0.66, height: 0.56, depth: 0.64, color: 0xf5c62f, ribbon: 0xef344d },
  { angle: 2.9, distance: 2.35, width: 0.74, height: 0.64, depth: 0.7, color: 0xd94e91, ribbon: 0xffe27a },
  { angle: 3.8, distance: 2.3, width: 0.7, height: 0.7, depth: 0.7, color: 0x39b36a, ribbon: 0xffffff },
  { angle: 4.6, distance: 2.35, width: 0.68, height: 0.58, depth: 0.66, color: 0x8a5ad6, ribbon: 0xffe27a },
  { angle: 5.45, distance: 2.3, width: 0.76, height: 0.66, depth: 0.7, color: 0xff8a2a, ribbon: 0xffffff }
]

const giftStart =
  TIMELINE.ornamentsStart + ornaments.length * TIMELINE.ornamentStep + TIMELINE.giftsGap

giftDefinitions.forEach((gift, index) => {
  const group = new THREE.Group()
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: gift.color,
    emissive: gift.color,
    emissiveIntensity: 0.25,
    roughness: 0.55
  })
  const ribbonMaterial = new THREE.MeshStandardMaterial({
    color: gift.ribbon,
    emissive: gift.ribbon,
    emissiveIntensity: 0.3,
    roughness: 0.5
  })

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(gift.width, gift.height, gift.depth),
    bodyMaterial
  )
  body.position.y = gift.height / 2

  const stripeA = new THREE.Mesh(
    new THREE.BoxGeometry(gift.width + 0.03, gift.height + 0.03, 0.12),
    ribbonMaterial
  )
  stripeA.position.y = gift.height / 2
  const stripeB = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, gift.height + 0.03, gift.depth + 0.03),
    ribbonMaterial
  )
  stripeB.position.y = gift.height / 2
  const bow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), ribbonMaterial)
  bow.position.y = gift.height + 0.06

  group.add(body, stripeA, stripeB, bow)
  group.position.set(
    Math.cos(gift.angle) * gift.distance,
    BASE_TOP,
    Math.sin(gift.angle) * gift.distance
  )
  group.rotation.y = -gift.angle + 0.3
  treeGroup.add(group)
  addReveal(group, giftStart + index * TIMELINE.giftStep, 0.5)
})

/* ---------------------------------- snow ----------------------------------- */
const snowflakeCount = 500
const snowPositions = new Float32Array(snowflakeCount * 3)
const snowSpeeds = new Float32Array(snowflakeCount)
for (let index = 0; index < snowflakeCount; index += 1) {
  const positionIndex = index * 3
  snowPositions[positionIndex] = Math.random() * 14 - 7
  snowPositions[positionIndex + 1] = Math.random() * 9
  snowPositions[positionIndex + 2] = Math.random() * 14 - 7
  snowSpeeds[index] = 0.5 + Math.random()
}

const snowGeometry = new THREE.BufferGeometry()
snowGeometry.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3))
const snowMaterial = new THREE.PointsMaterial({
  color: 0xffffff,
  size: 0.09,
  transparent: true,
  opacity: 0
})
const snowfall = new THREE.Points(snowGeometry, snowMaterial)
snowfall.visible = false
snowfall.frustumCulled = false
scene.add(snowfall)

let snowEnabled = true

const updateSnow = (time, delta) => {
  if (time < TIMELINE.snow) return
  snowfall.visible = snowEnabled
  if (!snowEnabled) return
  snowMaterial.opacity = 0.85 * clamp01((time - TIMELINE.snow) / 1.2)

  for (let index = 0; index < snowflakeCount; index += 1) {
    const positionIndex = index * 3
    snowPositions[positionIndex + 1] -= delta * snowSpeeds[index]
    if (snowPositions[positionIndex + 1] < 0.2) {
      snowPositions[positionIndex] = Math.random() * 14 - 7
      snowPositions[positionIndex + 1] = 8 + Math.random() * 1.5
      snowPositions[positionIndex + 2] = Math.random() * 14 - 7
    }
  }
  snowGeometry.attributes.position.needsUpdate = true
}

/* ------------------- music + toolbar buttons -------------------------------- */
// BASE_URL keeps the path correct if you deploy under /XMAS/ on GitHub Pages.
const audio = new Audio(`${import.meta.env.BASE_URL}Santa.opus`)
audio.loop = true

const musicBtn = document.getElementById('musicBtn')
const spinBtn = document.getElementById('spinBtn')
const snowBtn = document.getElementById('snowBtn')
const resetBtn = document.getElementById('resetBtn')

const playMusic = () => {
  audio.play().catch((error) => console.error('Could not play the music:', error))
}

audio.addEventListener('play', () => { if (musicBtn) musicBtn.textContent = '🎵 Music on' })
audio.addEventListener('pause', () => { if (musicBtn) musicBtn.textContent = '🔇 Music off' })

musicBtn?.addEventListener('click', () => {
  if (audio.paused) playMusic()
  else audio.pause()
})

let spinning = true
spinBtn?.addEventListener('click', () => {
  spinning = !spinning
  spinBtn.textContent = spinning ? '🔄 Spinning' : '⏸ Paused'
})

snowBtn?.addEventListener('click', () => {
  snowEnabled = !snowEnabled
  snowBtn.textContent = snowEnabled ? '❄️ Snow on' : '❄️ Snow off'
})

resetBtn?.addEventListener('click', () => controls.reset())

/* ------------------------------ ornament tooltip --------------------------- */
const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()
const hideOrnamentTip = () => {
  if (ornamentTip) ornamentTip.classList.remove('visible')
}

canvas.addEventListener('mousemove', (event) => {
  if (!ornamentTip) return
  const bounds = canvas.getBoundingClientRect()
  pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1
  pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1

  treeGroup.updateMatrixWorld(true)
  camera.updateMatrixWorld()
  raycaster.setFromCamera(pointer, camera)
  const visibleOrnaments = ornaments.filter((ornament) => ornament.visible)
  const [hit] = raycaster.intersectObjects(visibleOrnaments, false)

  if (hit) {
    ornamentTip.textContent = hit.object.userData.tooltip
    ornamentTip.classList.add('visible')
  } else {
    hideOrnamentTip()
  }
})
canvas.addEventListener('mouseleave', hideOrnamentTip)

/* ------------------------- colored-character renderer ---------------------- */
const context = canvas.getContext('2d')
const sampleCanvas = document.createElement('canvas')
const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true })
if (!context || !sampleContext) {
  throw new Error('Could not create the 2D canvas contexts.')
}

const characterRamp = ' .:-=+*#%@'
let canvasWidth = 1
let canvasHeight = 1
let pixelRatio = 1
let elapsedTime = 0
let lastFrameTime = performance.now()
let treeStarted = false

// Called by the intro when the person clicks "Proceed".
const startTree = () => {
  treeStarted = true
  elapsedTime = 0
  lastFrameTime = performance.now()
  resizeCanvas()
}

const resizeCanvas = () => {
  const bounds = canvas.getBoundingClientRect()
  canvasWidth = Math.max(1, bounds.width)
  canvasHeight = Math.max(1, bounds.height)
  pixelRatio = window.devicePixelRatio || 1

  canvas.width = Math.round(canvasWidth * pixelRatio)
  canvas.height = Math.round(canvasHeight * pixelRatio)

  camera.aspect = canvasWidth / canvasHeight
  camera.updateProjectionMatrix()
  renderHeight = Math.max(1, Math.round(renderWidth * canvasHeight / canvasWidth))
  renderer.setSize(renderWidth, renderHeight, false)
  sampleCanvas.width = renderWidth
  sampleCanvas.height = renderHeight
}

const renderFrame = () => {
  requestAnimationFrame(renderFrame)
  const now = performance.now()
  const delta = Math.min((now - lastFrameTime) / 1000, 0.1)
  lastFrameTime = now
  if (!treeStarted) return // nothing to draw until the intro is finished
  elapsedTime += delta

  updateReveals(elapsedTime)
  updateRibbon(elapsedTime)
  updateSnow(elapsedTime, delta)

  if (spinning) treeGroup.rotation.y += delta * 0.2

  controls.update()
  renderer.render(scene, camera)

  sampleContext.drawImage(renderer.domElement, 0, 0, renderWidth, renderHeight)
  const pixels = sampleContext.getImageData(0, 0, renderWidth, renderHeight).data
  const cellWidth = canvasWidth / renderWidth
  const cellHeight = canvasHeight / renderHeight
  const fontSize = cellHeight
  const glyphWidth = fontSize * 0.6

  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.setTransform(pixelRatio * cellWidth / glyphWidth, 0, 0, pixelRatio, 0, 0)
  context.font = `${fontSize}px monospace`
  context.textBaseline = 'top'

  for (let row = 0; row < renderHeight; row += 1) {
    for (let column = 0; column < renderWidth; column += 1) {
      const pixelIndex = (row * renderWidth + column) * 4
      const red = pixels[pixelIndex]
      const green = pixels[pixelIndex + 1]
      const blue = pixels[pixelIndex + 2]
      const brightness = 0.2126 * red + 0.7152 * green + 0.0722 * blue
      const rampIndex = Math.floor(brightness / 255 * (characterRamp.length - 1))

      context.fillStyle = `rgb(${red}, ${green}, ${blue})`
      context.fillText(
        characterRamp[rampIndex],
        column * glyphWidth,
        row * fontSize
      )
    }
  }
}

resizeCanvas()
window.addEventListener('resize', resizeCanvas)
renderFrame()

initIntro({ onAccept: playMusic, onProceed: startTree })