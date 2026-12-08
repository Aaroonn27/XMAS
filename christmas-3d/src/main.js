  import './style.css'
  import * as THREE from 'three'
  import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

  const canvas = document.getElementById('scene')
  const musicBtn = document.getElementById('musicBtn')
  const spinBtn = document.getElementById('spinBtn')
  const snowBtn = document.getElementById('snowBtn')
  const resetBtn = document.getElementById('resetBtn')
  const ornamentTip = document.getElementById('ornamentTip')

  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Canvas element #scene was not found.')
  }

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x05080a)

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  )
  camera.position.set(0, 3, 10)
  const startingCameraPosition = camera.position.clone()

  const renderer = new THREE.WebGLRenderer({ antialias: false })
  const renderWidth = 180
  let renderHeight = Math.max(
    1,
    Math.round(renderWidth * window.innerHeight / window.innerWidth)
  )
  renderer.setSize(renderWidth, renderHeight, false)

  scene.add(new THREE.AmbientLight(0xffffff, 1.2))
  const keyLight = new THREE.DirectionalLight(0xffffff, 2)
  keyLight.position.set(5, 8, 6)
  scene.add(keyLight)

  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.05
  resetBtn.addEventListener('click', () => {
    camera.position.copy(startingCameraPosition)
    controls.reset()
  })

  const treeGroup = new THREE.Group()
  treeGroup.visible = false
  scene.add(treeGroup)

  const treeMaterialColors = [0x123b2b, 0x174832, 0x1b5236, 0x205d3b, 0x246641]
  const treeLayers = [
    { radius: 2.2, height: 2.2, y: 1.25 },
    { radius: 1.8, height: 1.9, y: 2.1 },
    { radius: 1.4, height: 1.65, y: 2.9 },
    { radius: 1.0, height: 1.4, y: 3.65 },
    { radius: 0.65, height: 1.15, y: 4.35 }
  ]

  treeLayers.forEach((layer, index) => {
    const tree = new THREE.Mesh(
      new THREE.ConeGeometry(layer.radius, layer.height, 32),
      new THREE.MeshStandardMaterial({
        color: treeMaterialColors[index],
        roughness: 0.9
      })
    )
    tree.position.y = layer.y
    treeGroup.add(tree)
  })

  const snowBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.5, 2.5, 0.16, 48),
    new THREE.MeshStandardMaterial({ color: 0xf3f5ef, roughness: 0.85 })
  )
  snowBase.position.y = 0.08
  treeGroup.add(snowBase)

  const starShape = new THREE.Shape()
  for (let point = 0; point < 10; point += 1) {
    const angle = -Math.PI / 2 + point * Math.PI / 5
    const radius = point % 2 === 0 ? 0.48 : 0.21
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (point === 0) starShape.moveTo(x, y)
    else starShape.lineTo(x, y)
  }
  starShape.closePath()

  const star = new THREE.Mesh(
    new THREE.ExtrudeGeometry(starShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.035,
      bevelSegments: 2
    }),
    new THREE.MeshStandardMaterial({
      color: 0xffd36b,
      metalness: 0.65,
      roughness: 0.3
    })
  )
  star.position.set(0, 5.13, 0)
  star.visible = false
  treeGroup.add(star)

  const ribbonPoints = []
  for (let step = 0; step <= 180; step += 1) {
    const progress = step / 180
    const angle = progress * Math.PI * 8
    const radius = 2.3 - progress * 1.9
    ribbonPoints.push(new THREE.Vector3(
      Math.cos(angle) * radius,
      0.35 + progress * 4.6,
      Math.sin(angle) * radius
    ))
  }
  const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPoints)
  const ribbon = new THREE.Mesh(
    new THREE.TubeGeometry(ribbonCurve, 360, 0.045, 8, false),
    new THREE.MeshStandardMaterial({
      color: 0xd9ad55,
      metalness: 0.55,
      roughness: 0.35
    })
  )
  ribbon.visible = false
  treeGroup.add(ribbon)

  const ornaments = []
  const ornamentRevealStart = 2.4
  const ornamentRevealInterval = 0.12
  const ornamentColors = [0xd52f3f, 0x318bd0, 0xf2bd45, 0xe875a6]
  const ornamentNames = ['Red ornament', 'Blue ornament', 'Gold ornament', 'Pink ornament']
  const ornamentRings = [
    { y: 0.7, radius: 1.9, count: 5 },
    { y: 1.45, radius: 1.48, count: 5 },
    { y: 2.2, radius: 1.12, count: 4 },
    { y: 2.95, radius: 0.82, count: 4 },
    { y: 3.75, radius: 0.52, count: 3 },
    { y: 4.3, radius: 0.32, count: 2 }
  ]

  ornamentRings.forEach((ring, ringIndex) => {
    for (let index = 0; index < ring.count; index += 1) {
      const angle = (index / ring.count) * Math.PI * 2 + (ringIndex % 2) * 0.35
      const colorIndex = (index + ringIndex) % ornamentColors.length
      const ornament = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 20, 16),
        new THREE.MeshStandardMaterial({
          color: ornamentColors[colorIndex],
          metalness: 0.25,
          roughness: 0.25
        })
      )
      ornament.userData.tooltip = ornamentNames[colorIndex]
      ornament.position.set(
        Math.cos(angle) * ring.radius,
        ring.y,
        Math.sin(angle) * ring.radius
      )
      ornament.visible = false
      treeGroup.add(ornament)
      ornaments.push(ornament)
    }
  })

  const giftsGroup = new THREE.Group()
  giftsGroup.visible = false
  treeGroup.add(giftsGroup)
  const gifts = [
    { x: -1.75, z: 0.65, width: 0.75, height: 0.65, depth: 0.7, color: 0xa92e3d },
    { x: 1.65, z: 0.75, width: 0.8, height: 0.75, depth: 0.7, color: 0x244d75 },
    { x: -0.8, z: 1.85, width: 0.65, height: 0.55, depth: 0.65, color: 0xc49b4b },
    { x: 0.95, z: 1.8, width: 0.7, height: 0.6, depth: 0.65, color: 0x873b58 },
    { x: 0, z: -1.95, width: 0.7, height: 0.7, depth: 0.7, color: 0x38624c }
  ]

  gifts.forEach((gift) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(gift.width, gift.height, gift.depth),
      new THREE.MeshStandardMaterial({ color: gift.color, roughness: 0.55 })
    )
    box.position.set(gift.x, 0.16 + gift.height / 2, gift.z)
    giftsGroup.add(box)
  })

  const snowflakeCount = 400
  const snowPositions = new Float32Array(snowflakeCount * 3)
  const snowSpeeds = new Float32Array(snowflakeCount)
  for (let index = 0; index < snowflakeCount; index += 1) {
    const positionIndex = index * 3
    snowPositions[positionIndex] = Math.random() * 10 - 5
    snowPositions[positionIndex + 1] = Math.random() * 8
    snowPositions[positionIndex + 2] = Math.random() * 10 - 5
    snowSpeeds[index] = 0.5 + Math.random()
  }

  const snowGeometry = new THREE.BufferGeometry()
  snowGeometry.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3))
  const snowfall = new THREE.Points(
    snowGeometry,
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.07,
      transparent: true,
      opacity: 0.85
    })
  )
  scene.add(snowfall)

  const audio = new Audio('/Santa.opus')
  audio.loop = true
  musicBtn.textContent = 'Play music'
  musicBtn.addEventListener('click', () => {
    if (audio.paused) {
      audio.play().catch((error) => {
        musicBtn.textContent = 'Play music'
        console.error('Could not play /Santa.opus:', error)
      })
    } else {
      audio.pause()
    }
  })
  audio.addEventListener('play', () => {
    musicBtn.textContent = 'Pause music'
  })
  audio.addEventListener('pause', () => {
    musicBtn.textContent = 'Play music'
  })

  let snowEnabled = true
  snowBtn.addEventListener('click', () => {
    snowEnabled = !snowEnabled
    snowfall.visible = snowEnabled
    snowBtn.textContent = snowEnabled ? '❄ Snow on' : '❄ Snow off'
  })

  let isSpinning = true
  spinBtn.addEventListener('click', () => {
    isSpinning = !isSpinning
    spinBtn.textContent = isSpinning ? '⟳ Pause rotation' : '⟳ Resume rotation'
  })

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const hideOrnamentTip = () => ornamentTip.classList.remove('visible')

  canvas.addEventListener('mousemove', (event) => {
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
  const clock = new THREE.Clock()
  let elapsedTime = 0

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
    const delta = clock.getDelta()
    elapsedTime += delta

    if (elapsedTime >= 0.15) treeGroup.visible = true
    if (elapsedTime >= 1.2) star.visible = true
    if (elapsedTime >= 1.9) ribbon.visible = true
    ornaments.forEach((ornament, index) => {
      if (elapsedTime >= ornamentRevealStart + index * ornamentRevealInterval) {
        ornament.visible = true
      }
    })
    if (elapsedTime >= ornamentRevealStart + ornaments.length * ornamentRevealInterval + 0.3) {
      giftsGroup.visible = true
    }

    if (isSpinning) treeGroup.rotation.y += delta * 0.2
    for (let index = 0; index < snowflakeCount; index += 1) {
      const positionIndex = index * 3
      snowPositions[positionIndex + 1] -= delta * snowSpeeds[index]
      if (snowPositions[positionIndex + 1] < 0.2) {
        snowPositions[positionIndex] = Math.random() * 10 - 5
        snowPositions[positionIndex + 1] = 6 + Math.random() * 2
        snowPositions[positionIndex + 2] = Math.random() * 10 - 5
      }
    }
    snowGeometry.attributes.position.needsUpdate = true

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

