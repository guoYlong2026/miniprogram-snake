const GRID_SIZE = 20

Page({
  data: {
    score: 0,
    bestScore: 0,
    gameStatus: 'ready'
  },

  onLoad() {
    const bestScore = wx.getStorageSync('snakeBestScore') || 0
    this.setData({ bestScore })
  },

  onReady() {
    wx.createSelectorQuery()
      .select('#gameCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) return

        const canvas = res[0].node
        const size = res[0].size.width
        const dpr = wx.getSystemInfoSync().pixelRatio
        canvas.width = Math.floor(size * dpr)
        canvas.height = Math.floor(size * dpr)

        this.canvas = canvas
        this.ctx = canvas.getContext('2d')
        this.ctx.scale(dpr, dpr)
        this.canvasSize = size
        this.cellSize = size / GRID_SIZE
        this.resetGame()
        this.draw()
      })
  },

  onUnload() {
    this.stopTimer()
  },

  onHide() {
    if (this.data.gameStatus === 'playing') {
      this.setData({ gameStatus: 'paused' })
      this.stopTimer()
    }
  },

  resetGame() {
    this.snake = [
      { x: 9, y: 10 },
      { x: 8, y: 10 },
      { x: 7, y: 10 }
    ]
    this.direction = { x: 1, y: 0 }
    this.nextDirection = { x: 1, y: 0 }
    this.score = 0
    this.food = this.createFood()
    this.setData({ score: 0 })
  },

  createFood() {
    let food
    do {
      food = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      }
    } while (this.snake && this.snake.some(part => part.x === food.x && part.y === food.y))
    return food
  },

  startGame() {
    if (this.data.gameStatus === 'paused') {
      this.setData({ gameStatus: 'playing' })
      this.startTimer()
      return
    }

    this.resetGame()
    this.setData({ gameStatus: 'playing' })
    this.startTimer()
  },

  startTimer() {
    this.stopTimer()
    this.timer = setInterval(() => this.step(), 150)
  },

  stopTimer() {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  },

  togglePause() {
    if (this.data.gameStatus === 'playing') {
      this.stopTimer()
      this.setData({ gameStatus: 'paused' })
    } else if (this.data.gameStatus === 'paused') {
      this.startGame()
    }
  },

  step() {
    if (this.data.gameStatus !== 'playing') return

    this.direction = this.nextDirection
    const head = this.snake[0]
    const newHead = {
      x: head.x + this.direction.x,
      y: head.y + this.direction.y
    }

    const hitWall =
      newHead.x < 0 ||
      newHead.x >= GRID_SIZE ||
      newHead.y < 0 ||
      newHead.y >= GRID_SIZE

    const ateFood = newHead.x === this.food.x && newHead.y === this.food.y
    const bodyToCheck = ateFood ? this.snake : this.snake.slice(0, -1)
    const hitSelf = bodyToCheck.some(part => part.x === newHead.x && part.y === newHead.y)

    if (hitWall || hitSelf) {
      this.stopTimer()
      this.setData({ gameStatus: 'over' })
      this.draw()
      wx.vibrateShort({ type: 'medium' })
      return
    }

    this.snake.unshift(newHead)
    if (ateFood) {
      this.score += 10
      this.food = this.createFood()
      this.setData({ score: this.score })

      if (this.score > this.data.bestScore) {
        this.setData({ bestScore: this.score })
        wx.setStorage({ key: 'snakeBestScore', data: this.score })
      }

      wx.vibrateShort({ type: 'light' })
    } else {
      this.snake.pop()
    }

    this.draw()
  },

  setDirection(direction) {
    if (this.data.gameStatus !== 'playing') return

    const directions = {
      up: { x: 0, y: -1 },
      down: { x: 0, y: 1 },
      left: { x: -1, y: 0 },
      right: { x: 1, y: 0 }
    }
    const next = directions[direction]
    if (!next) return

    if (next.x + this.direction.x !== 0 || next.y + this.direction.y !== 0) {
      this.nextDirection = next
    }
  },

  onDirectionButton(event) {
    this.setDirection(event.currentTarget.dataset.direction)
  },

  onTouchStart(event) {
    const touch = event.touches[0]
    this.touchStartX = touch.clientX
    this.touchStartY = touch.clientY
  },

  onTouchEnd(event) {
    const touch = event.changedTouches[0]
    const dx = touch.clientX - this.touchStartX
    const dy = touch.clientY - this.touchStartY
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return

    if (Math.abs(dx) > Math.abs(dy)) {
      this.setDirection(dx > 0 ? 'right' : 'left')
    } else {
      this.setDirection(dy > 0 ? 'down' : 'up')
    }
  },

  draw() {
    if (!this.ctx || !this.canvasSize) return

    const ctx = this.ctx
    const size = this.canvasSize
    const cell = this.cellSize

    ctx.fillStyle = '#0b1220'
    ctx.fillRect(0, 0, size, size)

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)'
    ctx.lineWidth = 1
    for (let i = 1; i < GRID_SIZE; i++) {
      const position = i * cell
      ctx.beginPath()
      ctx.moveTo(position, 0)
      ctx.lineTo(position, size)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, position)
      ctx.lineTo(size, position)
      ctx.stroke()
    }

    if (this.food) {
      ctx.fillStyle = '#fb7185'
      ctx.beginPath()
      ctx.arc(
        (this.food.x + 0.5) * cell,
        (this.food.y + 0.5) * cell,
        cell * 0.34,
        0,
        Math.PI * 2
      )
      ctx.fill()
    }

    this.snake.forEach((part, index) => {
      const x = part.x * cell + 1.5
      const y = part.y * cell + 1.5
      ctx.fillStyle = index === 0 ? '#67e8f9' : '#22c55e'
      ctx.beginPath()
      ctx.roundRect(x, y, cell - 3, cell - 3, cell * 0.22)
      ctx.fill()

      if (index === 0) {
        ctx.fillStyle = '#083344'
        const eyeSize = cell * 0.1
        if (this.direction.x !== 0) {
          const eyeX = this.direction.x > 0 ? x + cell * 0.68 : x + cell * 0.22
          ctx.fillRect(eyeX, y + cell * 0.22, eyeSize, eyeSize)
          ctx.fillRect(eyeX, y + cell * 0.55, eyeSize, eyeSize)
        } else {
          const eyeY = this.direction.y > 0 ? y + cell * 0.68 : y + cell * 0.22
          ctx.fillRect(x + cell * 0.22, eyeY, eyeSize, eyeSize)
          ctx.fillRect(x + cell * 0.55, eyeY, eyeSize, eyeSize)
        }
      }
    })
  }
})
