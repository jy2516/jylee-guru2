'use client'

import Image from 'next/image'
import { ArrowDown, ArrowLeft, ArrowRight, Play, RotateCw } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'

type Point = [number, number]

type Shape = {
  cells: Point[]
  w: number
  h: number
  outline: Point[]
}

type PieceSpec = {
  id: string
  cells: Point[]
  src: string
  alt: string
  focus?: string
}

type LandedPiece = {
  id: string
  shape: Shape
  col: number
  row: number
  src: string
  alt: string
}

type Status = 'playing' | 'falling' | 'over' | 'won'

// Relative to one cell, so a finished board looks identical at any size.
const GAP_RATIO = 0.04
const CORNER_RADIUS_RATIO = 0.14
const BOARD_COLS = 4
const BOARD_ROWS = 8
// Empty rows above the ceiling where the next piece waits before it drops.
const SPAWN_ROWS = 2
const TOTAL_ROWS = BOARD_ROWS + SPAWN_ROWS
const MS_PER_ROW = 110
const BASE_DROP_MS = 260
// How long the finished board stays put before it flies to its place on the page.
const CLEAR_HOLD_MS = 900
const FLIGHT_MS = 1100

// The 8 pieces cover exactly 4 × 8 = 32 cells, so the board only fits them all
// when they are packed without a single gap.
const pieceSpecs: PieceSpec[] = [
  {
    id: 'stadium',
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
    src: '/images/stadium.webp',
    alt: '잠실야구장 전경',
  },
  {
    id: 'matrix',
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [2, 1],
    ],
    src: '/images/matrix.webp',
    alt: '영화 매트릭스',
  },
  {
    id: 'sekai',
    cells: [
      [2, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
    src: '/images/sekai.webp',
    alt: '프로젝트 세카이 캐릭터들',
  },
  {
    id: 'jamsil',
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ],
    src: '/images/jamsil.webp',
    alt: 'LG 트윈스 포스트시즌 응원석',
    focus: '17.5% 40%',
  },
  {
    id: 'book',
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [0, 1],
    ],
    src: '/images/book.webp',
    alt: '바다가 보이는 창가에서 읽는 책',
  },
  {
    id: 'selfie',
    cells: [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ],
    src: '/images/selfie.webp',
    alt: '브이를 하고 찍은 셀카',
  },
  {
    id: 'idol',
    cells: [
      [2, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
    src: '/images/idol.webp',
    alt: 'KAWAII LAB. 단체 사진',
  },
  {
    id: 'camel',
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [0, 1],
    ],
    src: '/images/camel.webp',
    alt: '사막에서 낙타 타기',
  },
]

function focusOf(id: string): CSSProperties {
  return { objectPosition: pieceSpecs.find((p) => p.id === id)?.focus }
}

// Traces the polyomino's border clockwise (y-down) so any rotation gets a matching outline.
function traceOutline(cells: Point[]): Point[] {
  const filled = new Set(cells.map(([x, y]) => `${x},${y}`))
  const has = (x: number, y: number) => filled.has(`${x},${y}`)
  const next = new Map<string, Point>()
  const key = ([x, y]: Point) => `${x},${y}`

  for (const [x, y] of cells) {
    if (!has(x, y - 1)) next.set(key([x, y]), [x + 1, y])
    if (!has(x + 1, y)) next.set(key([x + 1, y]), [x + 1, y + 1])
    if (!has(x, y + 1)) next.set(key([x + 1, y + 1]), [x, y + 1])
    if (!has(x - 1, y)) next.set(key([x, y + 1]), [x, y])
  }

  const start = [...next.keys()][0].split(',').map(Number) as Point
  const path: Point[] = [start]
  let cur = next.get(key(start))!
  while (key(cur) !== key(start)) {
    path.push(cur)
    cur = next.get(key(cur))!
  }

  return path.filter((p, i) => {
    const prev = path[(i - 1 + path.length) % path.length]
    const nxt = path[(i + 1) % path.length]
    const collinear = (prev[0] === p[0] && p[0] === nxt[0]) || (prev[1] === p[1] && p[1] === nxt[1])
    return !collinear
  })
}

function toShape(cells: Point[]): Shape {
  const minX = Math.min(...cells.map(([x]) => x))
  const minY = Math.min(...cells.map(([, y]) => y))
  const normalized = cells.map(([x, y]) => [x - minX, y - minY] as Point)
  return {
    cells: normalized,
    w: Math.max(...normalized.map(([x]) => x)) + 1,
    h: Math.max(...normalized.map(([, y]) => y)) + 1,
    outline: traceOutline(normalized),
  }
}

function rotateClockwise(shape: Shape): Shape {
  return toShape(shape.cells.map(([x, y]) => [shape.h - 1 - y, x] as Point))
}

function emptyBoard() {
  return Array.from({ length: BOARD_ROWS }, () => Array<boolean>(BOARD_COLS).fill(false))
}

// Returns the top row where the piece comes to rest in `col` (negative if it pokes above the ceiling).
function findLandingRow(board: boolean[][], shape: Shape, col: number) {
  const fits = (top: number) =>
    shape.cells.every(([x, y]) => {
      const r = top + y
      return r < BOARD_ROWS && (r < 0 || !board[r][col + x])
    })
  let top = -shape.h
  while (fits(top + 1)) top++
  return top
}

function clampCol(col: number, shape: Shape) {
  return Math.max(0, Math.min(BOARD_COLS - shape.w, col))
}

function spawnCol(shape: Shape) {
  return Math.floor((BOARD_COLS - shape.w) / 2)
}

function insetDirections(outline: Point[]) {
  const n = outline.length
  return outline.map(([x, y], i) => {
    const [px, py] = outline[(i - 1 + n) % n]
    const [nx, ny] = outline[(i + 1) % n]
    // Inward normal of a clockwise edge (y-down) is (-dy, dx).
    const inX = -Math.sign(y - py) + -Math.sign(ny - y)
    const inY = Math.sign(x - px) + Math.sign(nx - x)
    return [inX, inY] as Point
  })
}

function toClipPath({ outline, w, h }: Shape) {
  const dirs = insetDirections(outline)
  const points = outline.map(([x, y], i) => {
    const [inX, inY] = dirs[i]
    return `${((x + inX * GAP_RATIO) / w) * 100}% ${((y + inY * GAP_RATIO) / h) * 100}%`
  })
  return `polygon(${points.join(', ')})`
}

// clip-path: path() only accepts pixels, so corners are rounded against the measured size.
function toRoundedClipPath({ outline, w, h }: Shape, width: number, height: number) {
  const dirs = insetDirections(outline)
  const cell = width / w
  const pts = outline.map(([x, y], i): Point => [
    (x / w) * width + dirs[i][0] * GAP_RATIO * cell,
    (y / h) * height + dirs[i][1] * GAP_RATIO * cell,
  ])
  const n = pts.length
  const fmt = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`
  let d = ''
  pts.forEach((cur, i) => {
    const prev = pts[(i - 1 + n) % n]
    const next = pts[(i + 1) % n]
    const lenIn = Math.hypot(cur[0] - prev[0], cur[1] - prev[1])
    const lenOut = Math.hypot(next[0] - cur[0], next[1] - cur[1])
    const r = Math.min(CORNER_RADIUS_RATIO * cell, lenIn / 2, lenOut / 2)
    const before: Point = [cur[0] - ((cur[0] - prev[0]) / lenIn) * r, cur[1] - ((cur[1] - prev[1]) / lenIn) * r]
    const after: Point = [cur[0] + ((next[0] - cur[0]) / lenOut) * r, cur[1] + ((next[1] - cur[1]) / lenOut) * r]
    d += `${i === 0 ? 'M' : 'L'} ${fmt(before)} Q ${fmt(cur)} ${fmt(after)} `
  })
  return `path('${d}Z')`
}

function RoundedShape({ shape, className, children }: { shape: Shape; className: string; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // Measure before the first paint so the corners never flash unrounded.
    if (el.offsetWidth) setSize({ width: el.offsetWidth, height: el.offsetHeight })
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width, height })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const clipPath = size ? toRoundedClipPath(shape, size.width, size.height) : toClipPath(shape)

  return (
    <div ref={ref} className={className} style={{ clipPath }}>
      {children}
    </div>
  )
}

function placement(shape: Shape, col: number, boardRow: number): CSSProperties {
  return {
    left: `${(col / BOARD_COLS) * 100}%`,
    width: `${(shape.w / BOARD_COLS) * 100}%`,
    top: `${((boardRow + SPAWN_ROWS) / TOTAL_ROWS) * 100}%`,
    height: `${(shape.h / TOTAL_ROWS) * 100}%`,
  }
}

const initialShape = toShape(pieceSpecs[0].cells)

// One gap-free way to stack the pieces, in order: [clockwise turns, column]. Used by the skip button.
const SOLUTION: [number, number][] = [
  [0, 0],
  [0, 1],
  [0, 0],
  [1, 3],
  [3, 0],
  [0, 1],
  [0, 1],
  [0, 0],
]

function solvedPieces(): LandedPiece[] {
  const board = emptyBoard()
  return pieceSpecs.map(({ id, cells, src, alt }, i) => {
    const [turns, col] = SOLUTION[i]
    let shape = toShape(cells)
    for (let t = 0; t < turns; t++) shape = rotateClockwise(shape)
    const row = findLandingRow(board, shape, col)
    shape.cells.forEach(([x, y]) => {
      board[row + y][col + x] = true
    })
    return { id, shape, col, row, src, alt }
  })
}

const SOLVED = solvedPieces()
// Same breakpoint as the mobile layout in globals.css. Wider screens skip the game.
const DESKTOP_QUERY = '(min-width: 821px)'
// From this width the page has a side column with room to play in place.
const ASIDE_QUERY = '(min-width: 980px)'

type Rect = { left: number; top: number; width: number; height: number }

type Finished = { pieces: LandedPiece[]; from: Rect }

// 'game': the tetris covers the page. 'flying': the finished board travels to its slot. 'done': the page.
type Phase = 'game' | 'flying' | 'done'

// 'intro': covers the page on phones. 'replay': same, opened by the button. 'aside': played in the side column.
type Variant = 'intro' | 'replay' | 'aside'

type StackState = {
  phase: Phase
  pieces: LandedPiece[]
  isReplay: boolean
  isPlayingAside: boolean
  isRestart: boolean
  play: () => void
  quit: () => void
  finishAside: (pieces: LandedPiece[], from: Rect) => void
}

const StackContext = createContext<StackState | null>(null)

function useStack() {
  const stack = useContext(StackContext)
  if (!stack) throw new Error('useStack must be used inside StackIntro')
  return stack
}

function FinishedBoard({ pieces }: { pieces: LandedPiece[] }) {
  return pieces.map((piece) => (
    <div
      key={piece.id}
      className="stack-piece"
      style={{
        left: `${(piece.col / BOARD_COLS) * 100}%`,
        width: `${(piece.shape.w / BOARD_COLS) * 100}%`,
        top: `${(piece.row / BOARD_ROWS) * 100}%`,
        height: `${(piece.shape.h / BOARD_ROWS) * 100}%`,
      }}
    >
      <RoundedShape shape={piece.shape} className="stack-shape">
        <Image
          src={piece.src}
          alt={piece.alt}
          fill
          sizes="320px"
          loading="eager"
          className="stack-img"
          style={focusOf(piece.id)}
        />
      </RoundedShape>
    </div>
  ))
}

// The place on the page where the finished board ends up. CSS shows one slot per screen size.
export function StackSlot({ className }: { className: string }) {
  const { phase, pieces, isReplay } = useStack()
  return (
    <div
      className={`stack-slot ${className}${phase === 'done' ? ' is-filled' : ''}${isReplay && phase !== 'done' ? ' is-away' : ''}`}
      data-stack-slot=""
    >
      <FinishedBoard pieces={pieces} />
    </div>
  )
}

function PlayButton({ label }: { label: string }) {
  const { play } = useStack()
  return (
    <button type="button" className="stack-play" onClick={play}>
      <Play aria-hidden="true" />
      <span>{label}</span>
    </button>
  )
}

export function StackHero() {
  return (
    <div className="stack-hero">
      <StackSlot className="stack-slot-hero" />
      <PlayButton label="테트리스 하기" />
    </div>
  )
}

export function StackAside() {
  const { isPlayingAside, isRestart, finishAside, quit } = useStack()
  return (
    <aside className="stack-aside" aria-label="관심사 사진 테트리스">
      {isPlayingAside ? (
        <StackGame variant="aside" autoFocus={isRestart} onWin={finishAside} onQuit={quit} />
      ) : (
        <>
          <div className="stack-head">
            <span>Interests</span>
          </div>
          <StackSlot className="stack-slot-aside" />
          <PlayButton label="다시 하기" />
        </>
      )}
    </aside>
  )
}

export function StackIntro({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('game')
  const [finished, setFinished] = useState<Finished | null>(null)
  const [isReplay, setIsReplay] = useState(false)
  // The side column starts as an empty board, ready to play.
  const [isPlayingAside, setIsPlayingAside] = useState(true)
  const [isRestart, setIsRestart] = useState(false)
  const flight = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLDivElement>(null)

  // Also fires when a phone is turned sideways, since CSS hides the game there.
  useLayoutEffect(() => {
    const desktop = window.matchMedia(DESKTOP_QUERY)
    const showPage = () => {
      if (desktop.matches) setPhase('done')
    }
    showPage()
    desktop.addEventListener('change', showPage)
    return () => desktop.removeEventListener('change', showPage)
  }, [])

  const handleWin = useCallback((pieces: LandedPiece[], from: Rect) => {
    setFinished({ pieces, from })
    setPhase('flying')
  }, [])

  const play = useCallback(() => {
    if (window.matchMedia(ASIDE_QUERY).matches) {
      setIsRestart(true)
      setIsPlayingAside(true)
      return
    }
    setIsReplay(true)
    setPhase('game')
  }, [])

  const quit = useCallback(() => {
    setIsPlayingAside(false)
    setPhase('done')
  }, [])

  const finishAside = useCallback((pieces: LandedPiece[], from: Rect) => {
    setFinished({ pieces, from })
    setIsPlayingAside(false)
  }, [])

  useLayoutEffect(() => {
    if (phase !== 'flying' || !finished || !flight.current) return
    window.scrollTo({ top: 0, behavior: 'instant' })
    const slot = [...document.querySelectorAll<HTMLElement>('[data-stack-slot]')].find((el) => el.offsetWidth > 0)
    if (!slot) {
      setPhase('done')
      return
    }
    const { from } = finished
    const to = slot.getBoundingClientRect()
    const animation = flight.current.animate(
      [
        { transform: 'none' },
        {
          transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`,
        },
      ],
      { duration: FLIGHT_MS, easing: 'cubic-bezier(0.65, 0, 0.2, 1)', fill: 'forwards' },
    )
    animation.onfinish = () => setPhase('done')
    return () => animation.cancel()
  }, [phase, finished])

  useEffect(() => {
    if (phase === 'flying') return () => page.current?.focus({ preventScroll: true })
  }, [phase])

  return (
    <StackContext.Provider
      value={{
        phase,
        pieces: finished?.pieces ?? SOLVED,
        isReplay,
        isPlayingAside,
        isRestart,
        play,
        quit,
        finishAside,
      }}
    >
      <div ref={page} className="page-shell" inert={phase !== 'done'} tabIndex={-1}>
        {children}
      </div>
      {phase !== 'done' && (
        <StackGame
          variant={isReplay ? 'replay' : 'intro'}
          autoFocus={isReplay}
          leaving={phase === 'flying'}
          onWin={handleWin}
          onQuit={quit}
        />
      )}
      {phase === 'flying' && finished && (
        <div ref={flight} className="stack-flight" style={finished.from} aria-hidden="true">
          <FinishedBoard pieces={finished.pieces} />
        </div>
      )}
    </StackContext.Provider>
  )
}

function StackGame({
  variant,
  autoFocus = false,
  leaving = false,
  onWin,
  onQuit,
}: {
  variant: Variant
  autoFocus?: boolean
  leaving?: boolean
  onWin: (pieces: LandedPiece[], from: Rect) => void
  onQuit: () => void
}) {
  const [board, setBoard] = useState(emptyBoard)
  const [landed, setLanded] = useState<LandedPiece[]>([])
  const [index, setIndex] = useState(0)
  const [shape, setShape] = useState<Shape>(initialShape)
  const [col, setCol] = useState(() => spawnCol(initialShape))
  const [status, setStatus] = useState<Status>('playing')
  const [fall, setFall] = useState<{ row: number; ms: number } | null>(null)
  const timer = useRef<number | null>(null)
  const well = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLElement>(null)

  useEffect(() => {
    if (autoFocus) screen.current?.querySelector<HTMLElement>('.stack-board')?.focus({ preventScroll: true })
  }, [autoFocus])

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current)
    },
    [],
  )

  useEffect(() => {
    if (status !== 'won') return
    const hold = window.setTimeout(() => {
      const { left, top, width, height } = well.current!.getBoundingClientRect()
      onWin(landed, { left, top, width, height })
    }, CLEAR_HOLD_MS)
    return () => window.clearTimeout(hold)
  }, [status, landed, onWin])

  const quitLabel = variant === 'aside' ? '완성본 보기' : '그만하기'
  const spec = pieceSpecs[index]
  const upcoming = pieceSpecs[index + 1]
  const active = status === 'playing' || status === 'falling'
  const landingRow = active ? findLandingRow(board, shape, col) : 0

  const move = useCallback(
    (delta: number) => {
      if (status !== 'playing') return
      setCol((c) => clampCol(c + delta, shape))
    },
    [status, shape],
  )

  const rotate = useCallback(() => {
    if (status !== 'playing') return
    const rotated = rotateClockwise(shape)
    setShape(rotated)
    setCol((c) => clampCol(c, rotated))
  }, [status, shape])

  const land = useCallback(
    (row: number) => {
      const nextBoard = board.map((r) => [...r])
      shape.cells.forEach(([x, y]) => {
        if (row + y >= 0) nextBoard[row + y][col + x] = true
      })
      setBoard(nextBoard)
      setLanded((list) => [...list, { id: spec.id, shape, col, row, src: spec.src, alt: spec.alt }])
      setFall(null)

      if (row < 0) {
        setStatus('over')
        return
      }
      const nextIndex = index + 1
      if (nextIndex >= pieceSpecs.length) {
        setStatus('won')
        return
      }
      const nextShape = toShape(pieceSpecs[nextIndex].cells)
      setIndex(nextIndex)
      setShape(nextShape)
      setCol(spawnCol(nextShape))
      setStatus('playing')
    },
    [board, shape, col, spec, index],
  )

  const drop = useCallback(() => {
    if (status !== 'playing') return
    const row = findLandingRow(board, shape, col)
    const ms = BASE_DROP_MS + (row + shape.h) * MS_PER_ROW
    setStatus('falling')
    setFall({ row, ms })
    timer.current = window.setTimeout(() => land(row), ms)
  }, [status, board, shape, col, land])

  // Shows the finished board; the 'won' effect then sends it to the page as usual.
  function skip() {
    if (timer.current) window.clearTimeout(timer.current)
    setFall(null)
    setLanded(SOLVED)
    setStatus('won')
  }

  function reset() {
    if (timer.current) window.clearTimeout(timer.current)
    setBoard(emptyBoard())
    setLanded([])
    setIndex(0)
    setShape(initialShape)
    setCol(spawnCol(initialShape))
    setFall(null)
    setStatus('playing')
  }

  // Listens on the window so the keys work right away, without clicking the board first.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      // Beside the page, leave the arrow keys to scrolling unless the game has the focus.
      if (variant === 'aside' && !screen.current?.contains(e.target as Node)) return
      const onButton = e.target instanceof HTMLElement && e.target.closest('button')
      if (onButton && (e.key === ' ' || e.key === 'Enter')) return
      const actions: Record<string, () => void> = {
        ArrowLeft: () => move(-1),
        ArrowRight: () => move(1),
        ArrowUp: rotate,
        r: rotate,
        R: rotate,
        ArrowDown: drop,
        ' ': drop,
        Enter: drop,
      }
      const action = actions[e.key]
      if (!action) return
      e.preventDefault()
      if (!e.repeat || e.key === 'ArrowLeft' || e.key === 'ArrowRight') action()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [variant, move, rotate, drop])

  const statusText =
    status === 'over' ? '천장에 닿았어요' : status === 'won' ? '8개 모두 완성!' : `${index + 1} / ${pieceSpecs.length}`

  return (
    <section
      ref={screen}
      className={`${variant === 'aside' ? 'game-aside' : 'game-screen'}${variant === 'replay' ? ' is-replay' : ''}${leaving ? ' is-leaving' : ''}`}
      aria-label="관심사 사진 테트리스"
    >
      <div className="game-panel">
        <button
          type="button"
          className="game-skip"
          onClick={variant === 'intro' ? skip : onQuit}
          disabled={status === 'won'}
        >
          {variant === 'intro' ? '건너뛰기' : quitLabel}
        </button>
        {variant === 'intro' && (
          <p className="game-guide">
            <span className="game-badge">MISSION</span>테트리스 클리어 시 페이지 열림
          </p>
        )}
        <div className="stack-head">
          <span>Interests</span>
          <span className="stack-status" aria-live="polite">
            {statusText}
          </span>
        </div>

        <div
          className={`stack-board${status === 'playing' ? ' is-playable' : ''}${status === 'over' ? ' is-over' : ''}`}
          role="application"
          aria-label="사진 테트리스 보드. 왼쪽, 오른쪽 화살표로 이동, 위쪽 화살표로 회전, 스페이스로 떨어뜨리기"
          tabIndex={0}
        >
          <div className="stack-field">
            <div
              className="stack-spawn"
              style={{ height: `${(SPAWN_ROWS / TOTAL_ROWS) * 100}%` }}
              aria-hidden="true"
            ></div>

            <div
              ref={well}
              className="stack-well"
              style={{ top: `${(SPAWN_ROWS / TOTAL_ROWS) * 100}%` }}
              aria-hidden="true"
            />

            {upcoming && (
              <div className="stack-preload" aria-hidden="true">
                <Image src={upcoming.src} alt="" fill sizes="320px" loading="eager" />
              </div>
            )}

            {landed.map((piece) => (
              <div
                key={piece.id}
                className="stack-piece is-landed"
                style={placement(piece.shape, piece.col, piece.row)}
              >
                <RoundedShape shape={piece.shape} className="stack-shape">
                  <Image
                    src={piece.src || '/placeholder.svg'}
                    alt={piece.alt}
                    fill
                    sizes="320px"
                    loading="eager"
                    className="stack-img"
                    style={focusOf(piece.id)}
                  />
                </RoundedShape>
              </div>
            ))}

            {status === 'playing' && (
              <div
                className={`stack-ghost${landingRow < 0 ? ' is-danger' : ''}`}
                aria-hidden="true"
                style={placement(shape, col, landingRow)}
              >
                <RoundedShape shape={shape} className="stack-ghost-fill" />
              </div>
            )}

            {active && (
              <div
                key={spec.id}
                className={`stack-piece ${status === 'falling' ? 'is-falling' : 'is-waiting'}`}
                style={{
                  ...placement(shape, col, fall ? fall.row : -shape.h),
                  transitionDuration: fall ? `${fall.ms}ms` : undefined,
                }}
              >
                <RoundedShape shape={shape} className="stack-shape">
                  <Image
                    src={spec.src || '/placeholder.svg'}
                    alt={spec.alt}
                    fill
                    sizes="320px"
                    loading="eager"
                    className="stack-img"
                    style={focusOf(spec.id)}
                  />
                </RoundedShape>
              </div>
            )}

            {(status === 'over' || status === 'won') && (
              <div className={`stack-overlay is-${status}`}>
                <p className="stack-overlay-title">{status === 'over' ? 'GAME OVER' : 'CLEAR'}</p>
                {status === 'over' && (
                  <>
                    <button type="button" className="stack-replay" onClick={reset}>
                      다시 하기
                    </button>
                    <button type="button" className="stack-replay" onClick={variant === 'intro' ? skip : onQuit}>
                      {variant === 'intro' ? '페이지 바로가기' : quitLabel}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="stack-controls">
          <button
            type="button"
            className="stack-ctrl"
            onClick={() => move(-1)}
            disabled={status !== 'playing'}
            aria-label="왼쪽으로 이동"
          >
            <ArrowLeft aria-hidden="true" />
          </button>
          <button type="button" className="stack-ctrl" onClick={rotate} disabled={status !== 'playing'}>
            <RotateCw aria-hidden="true" />
            <span>회전</span>
          </button>
          <button
            type="button"
            className="stack-ctrl"
            onClick={() => move(1)}
            disabled={status !== 'playing'}
            aria-label="오른쪽으로 이동"
          >
            <ArrowRight aria-hidden="true" />
          </button>
          <button type="button" className="stack-ctrl is-primary" onClick={drop} disabled={status !== 'playing'}>
            <ArrowDown aria-hidden="true" />
            <span>떨어뜨리기</span>
          </button>
        </div>
        <p className="stack-keys">{variant === 'aside' && '보드 클릭 후 '}← → 이동 · ↑ 회전 · Space 떨어뜨리기</p>
      </div>
    </section>
  )
}
