import Phaser from 'phaser'
import './style.css'

const WIDTH = 960
const HEIGHT = 540
const WORLD_WIDTH = 3100
const GROUND_Y = 490

class PlatformerScene extends Phaser.Scene {
  constructor() {
    super('platformer')
    this.score = 0
    this.lives = 3
    this.lastGroundedAt = -Infinity
    this.jumpPressedAt = -Infinity
    this.jumpConsumed = false
    this.invulnerableUntil = 0
    this.touchDirection = 0
    this.touchJump = false
  }

  create() {
    this.score = 0
    this.lives = 3
    this.lastGroundedAt = -Infinity
    this.jumpPressedAt = -Infinity
    this.jumpConsumed = false
    this.invulnerableUntil = 0
    this.createTextures()
    this.drawBackdrop()
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, HEIGHT + 140)
    this.physics.world.gravity.y = 1250

    this.platforms = this.physics.add.staticGroup()
    const ledges = [
      [0, GROUND_Y, 730, 50],
      [815, 425, 300, 24],
      [1160, GROUND_Y, 480, 50],
      [1430, 365, 260, 24],
      [1715, GROUND_Y, 470, 50],
      [1900, 410, 180, 22],
      [2250, GROUND_Y, 850, 50],
      [420, 360, 170, 22],
      [665, 300, 145, 22],
      [1030, 320, 140, 22],
      [2110, 330, 160, 22],
    ]
    ledges.forEach(([x, y, width, height]) => this.addPlatform(x, y, width, height))

    this.player = this.physics.add.sprite(110, 425, 'player')
    this.player.setSize(25, 38).setOffset(7, 7).setCollideWorldBounds(true)
    this.player.setMaxVelocity(310, 900)
    this.physics.add.collider(this.player, this.platforms)

    this.coins = this.physics.add.staticGroup()
    ;[
      [270, 420], [480, 310], [715, 250], [900, 375], [1080, 265],
      [1280, 420], [1510, 310], [1625, 420], [1960, 355], [2160, 275],
      [2410, 420], [2600, 420], [2780, 420], [2950, 420],
    ].forEach(([x, y]) => this.addCoin(x, y))
    this.physics.add.overlap(this.player, this.coins, this.collectCoin, undefined, this)

    this.enemies = this.physics.add.group({ allowGravity: true })
    ;[
      { x: 550, min: 455, max: 680, speed: 80 },
      { x: 1320, min: 1220, max: 1580, speed: 100 },
      { x: 1990, min: 1840, max: 2140, speed: 95 },
      { x: 2670, min: 2470, max: 2950, speed: 110 },
    ].forEach(({ x, min, max, speed }) => {
      const enemy = this.enemies.create(x, GROUND_Y - 22, 'enemy')
      enemy.setSize(34, 30).setCollideWorldBounds(true)
      enemy.setBounce(0)
      enemy.setVelocityX(speed)
      enemy.setData({ min, max, speed })
    })
    this.physics.add.collider(this.enemies, this.platforms)
    this.physics.add.overlap(this.player, this.enemies, this.hitEnemy, undefined, this)

    this.addFinishFlag()
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, HEIGHT)
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08)
    this.cameras.main.setDeadzone(260, 120)
    this.createHud()

    this.cursors = this.input.keyboard.createCursorKeys()
    this.keys = this.input.keyboard.addKeys('A,D,W,SPACE,R')
    this.input.keyboard.on('keydown-SPACE', this.bufferJump, this)
    this.input.keyboard.on('keydown-W', this.bufferJump, this)
    this.input.keyboard.on('keydown-UP', this.bufferJump, this)
    this.events.once('shutdown', () => {
      this.input.keyboard.off('keydown-SPACE', this.bufferJump, this)
      this.input.keyboard.off('keydown-W', this.bufferJump, this)
      this.input.keyboard.off('keydown-UP', this.bufferJump, this)
    })
    this.sceneCompleted = false
    this.gameOver = false
    this.updateHud()
  }

  createTextures() {
    if (this.textures.exists('player')) return

    const g = this.make.graphics({ x: 0, y: 0, add: false })

    g.fillStyle(0x5de0c1).fillRoundedRect(2, 2, 38, 48, 12)
    g.fillStyle(0x193b50).fillRoundedRect(8, 24, 27, 21, 6)
    g.fillStyle(0xfff3d0).fillRoundedRect(25, 11, 10, 12, 4)
    g.fillStyle(0x193b50).fillCircle(31, 16, 2)
    g.fillStyle(0xedae53).fillRoundedRect(3, 43, 16, 7, 3)
    g.fillStyle(0xedae53).fillRoundedRect(23, 43, 15, 7, 3)
    g.generateTexture('player', 42, 52)
    g.clear()

    g.fillStyle(0xf17c67).fillRoundedRect(2, 4, 38, 34, 12)
    g.fillStyle(0xffd982).fillCircle(14, 17, 3)
    g.fillStyle(0xffd982).fillCircle(28, 17, 3)
    g.fillStyle(0x193b50).fillRoundedRect(8, 32, 27, 7, 3)
    g.generateTexture('enemy', 42, 42)
    g.clear()

    g.fillStyle(0xffd166).fillCircle(12, 12, 10)
    g.lineStyle(3, 0xfff3d0, 1).strokeCircle(12, 12, 7)
    g.generateTexture('coin', 24, 24)
    g.clear()

    g.fillStyle(0x28645e).fillRoundedRect(0, 9, 64, 34, 8)
    g.fillStyle(0x43a18e).fillRect(0, 9, 64, 8)
    g.fillStyle(0x183f48).fillRect(0, 38, 64, 5)
    g.generateTexture('platform', 64, 48)
    g.destroy()
  }

  drawBackdrop() {
    this.cameras.main.setBackgroundColor('#172b46')
    const far = this.add.graphics().setScrollFactor(0.18).setDepth(-10)
    far.fillStyle(0x263e5a, 1)
    far.fillPoints([
      new Phaser.Geom.Point(0, 420), new Phaser.Geom.Point(0, 300),
      new Phaser.Geom.Point(150, 210), new Phaser.Geom.Point(300, 330),
      new Phaser.Geom.Point(475, 185), new Phaser.Geom.Point(690, 350),
      new Phaser.Geom.Point(850, 225), new Phaser.Geom.Point(1100, 400),
      new Phaser.Geom.Point(1270, 270), new Phaser.Geom.Point(1450, 385),
      new Phaser.Geom.Point(1620, 245), new Phaser.Geom.Point(1790, 400),
      new Phaser.Geom.Point(1790, 540), new Phaser.Geom.Point(0, 540),
    ], true)
    far.fillStyle(0x31536a, 1)
    far.fillPoints([
      new Phaser.Geom.Point(0, 470), new Phaser.Geom.Point(0, 370),
      new Phaser.Geom.Point(190, 300), new Phaser.Geom.Point(370, 430),
      new Phaser.Geom.Point(570, 290), new Phaser.Geom.Point(780, 440),
      new Phaser.Geom.Point(960, 320), new Phaser.Geom.Point(1120, 445),
      new Phaser.Geom.Point(1320, 340), new Phaser.Geom.Point(1480, 465),
      new Phaser.Geom.Point(1640, 330), new Phaser.Geom.Point(1790, 455),
      new Phaser.Geom.Point(1790, 540), new Phaser.Geom.Point(0, 540),
    ], true)
    for (let x = 70; x < WIDTH + 180; x += 185) {
      this.add.circle(x, 92 + ((x / 185) % 2) * 55, 2, 0xffd166, 0.7)
        .setScrollFactor(0.22).setDepth(-9)
    }
  }

  addPlatform(x, y, width, height) {
    const platform = this.platforms.create(x + width / 2, y + height / 2, 'platform')
    platform.setDisplaySize(width, height)
    platform.refreshBody()
  }

  addCoin(x, y) {
    const coin = this.coins.create(x, y, 'coin')
    coin.refreshBody()
    this.tweens.add({
      targets: coin,
      y: y - 7,
      duration: 750 + (x % 4) * 70,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
  }

  addFinishFlag() {
    const flag = this.add.container(3020, GROUND_Y - 74)
    flag.add([
      this.add.rectangle(0, 34, 5, 100, 0xfff3d0),
      this.add.triangle(27, 3, 0, 0, 52, 16, 0, 32, 0xffd166).setOrigin(0.5),
      this.add.circle(0, -18, 8, 0xffd166),
    ])
    flag.setDepth(2)
    this.add.rectangle(3020, GROUND_Y - 20, 54, 7, 0xffd166).setDepth(2)
  }

  createHud() {
    this.hud = this.add.container(24, 20).setScrollFactor(0).setDepth(20)
    const panel = this.add.rectangle(0, 0, 260, 62, 0x10233a, 0.86)
      .setOrigin(0).setStrokeStyle(1, 0x52667c, 0.8)
    this.scoreText = this.add.text(18, 12, '', {
      fontFamily: 'monospace', fontSize: '15px', color: '#fff3d0', fontStyle: 'bold',
    })
    this.lifeText = this.add.text(18, 36, '', {
      fontFamily: 'monospace', fontSize: '11px', color: '#83e7cb',
    })
    this.hud.add([panel, this.scoreText, this.lifeText])
    this.message = this.add.text(WIDTH / 2, HEIGHT / 2, '', {
      fontFamily: 'monospace', fontSize: '24px', color: '#fff3d0',
      backgroundColor: '#10233a', padding: { x: 22, y: 18 }, align: 'center',
      lineSpacing: 10,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(30).setVisible(false)
    this.progress = this.add.text(WIDTH - 24, 29, 'REACH THE FLAG  →', {
      fontFamily: 'monospace', fontSize: '11px', color: '#c4d6e0',
      backgroundColor: '#10233a99', padding: { x: 12, y: 9 },
    }).setOrigin(1, 0).setScrollFactor(0).setDepth(20)
  }

  updateHud() {
    this.scoreText.setText(`✦ ${String(this.score).padStart(4, '0')}`)
    this.lifeText.setText(`HEARTS  ${'♥ '.repeat(this.lives).trim() || '—'}`)
  }

  bufferJump() {
    this.jumpPressedAt = this.time.now
  }

  update(time) {
    if (this.gameOver || this.sceneCompleted) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.R)) this.scene.restart()
      return
    }

    const left = this.cursors.left.isDown || this.keys.A.isDown || this.touchDirection < 0
    const right = this.cursors.right.isDown || this.keys.D.isDown || this.touchDirection > 0
    const grounded = this.player.body.blocked.down || this.player.body.touching.down
    if (grounded) {
      this.lastGroundedAt = time
      this.jumpConsumed = false
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.space)) this.bufferJump()
    const jumpBuffered = time - this.jumpPressedAt <= 135
    const coyoteAvailable = time - this.lastGroundedAt <= 115
    if (jumpBuffered && coyoteAvailable && !this.jumpConsumed) {
      this.player.setVelocityY(-510)
      this.jumpConsumed = true
      this.jumpPressedAt = -Infinity
      this.lastGroundedAt = -Infinity
    }

    const direction = Number(right) - Number(left)
    this.player.setVelocityX(direction * 245)
    if (direction !== 0) this.player.setFlipX(direction < 0)
    this.player.setAlpha(time < this.invulnerableUntil && Math.floor(time / 90) % 2 === 0 ? 0.45 : 1)

    this.enemies.children.iterate((enemy) => {
      if (!enemy?.active) return
      const { min, max, speed } = enemy.data.values
      if (enemy.x <= min) enemy.setVelocityX(speed)
      if (enemy.x >= max) enemy.setVelocityX(-speed)
      enemy.setFlipX(enemy.body.velocity.x < 0)
    })

    if (this.player.y > HEIGHT + 70) this.loseLife()
    if (this.player.x >= 2990) this.completeLevel()
    this.progress.setText(`LEVEL 01   ${Math.min(100, Math.floor((this.player.x / 3020) * 100))}%`)
  }

  collectCoin(_player, coin) {
    if (!coin.active) return
    coin.disableBody(true, true)
    this.score += 10
    this.updateHud()
  }

  hitEnemy(player, enemy) {
    if (!enemy.active || this.time.now < this.invulnerableUntil) return
    const playerBottom = player.body.y + player.body.height
    if (player.body.velocity.y > 60 && playerBottom - enemy.body.y < 20) {
      enemy.disableBody(true, true)
      player.setVelocityY(-365)
      this.score += 50
      this.updateHud()
      return
    }
    this.loseLife()
  }

  loseLife() {
    if (this.time.now < this.invulnerableUntil || this.gameOver) return
    this.lives -= 1
    this.updateHud()
    if (this.lives <= 0) {
      this.gameOver = true
      this.player.setVelocity(0, 0)
      this.message.setText('OUT OF LIVES\nPress R or tap restart').setVisible(true)
      return
    }
    this.invulnerableUntil = this.time.now + 1500
    this.player.setPosition(Math.max(110, this.player.x - 100), 380)
    this.player.setVelocity(0, 0)
    this.lastGroundedAt = -Infinity
    this.jumpConsumed = false
  }

  completeLevel() {
    if (this.sceneCompleted) return
    this.sceneCompleted = true
    this.player.setVelocity(0, 0)
    this.message.setText(`LEVEL CLEAR!\nSCORE  ${this.score}\nPress R or tap restart`).setVisible(true)
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: WIDTH,
  height: HEIGHT,
  parent: 'game-canvas',
  backgroundColor: '#172b46',
  render: { antialias: true, pixelArt: false },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: PlatformerScene,
})

const scene = () => game.scene.getScene('platformer')
document.querySelectorAll('[data-direction]').forEach((button) => {
  const direction = Number(button.dataset.direction)
  const start = (event) => {
    event.preventDefault()
    scene().touchDirection = direction
  }
  const stop = () => {
    if (scene().touchDirection === direction) scene().touchDirection = 0
  }
  button.addEventListener('pointerdown', start)
  button.addEventListener('pointerup', stop)
  button.addEventListener('pointerleave', stop)
  button.addEventListener('pointercancel', stop)
})
const jumpButton = document.querySelector('[data-jump]')
jumpButton.addEventListener('pointerdown', (event) => {
  event.preventDefault()
  scene().bufferJump()
})
document.querySelector('[data-restart]').addEventListener('click', () => scene().scene.restart())

window.addEventListener('beforeunload', () => game.destroy(true))
