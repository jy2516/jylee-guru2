'use client'

import Image from 'next/image'
import { ArrowDown, ArrowLeft, ArrowRight, RotateCw } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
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

const GAP_PX = 3
const CORNER_RADIUS_PX = 10
const BOARD_COLS = 4
const BOARD_ROWS = 8
// Empty rows above the ceiling where the next piece waits before it drops.
const SPAWN_ROWS = 2
const TOTAL_ROWS = BOARD_ROWS + SPAWN_ROWS
const MS_PER_ROW = 110
const BASE_DROP_MS = 260

// The 8 pieces cover exactly 4 × 8 = 32 cells, so the board only fits them all
// when they are packed without a single gap.
const pieceSpecs: PieceSpec[] = [
  { id: 'baseball', cells: [[0, 0], [0, 1], [1, 1], [2, 1]], src: '/images/baseball.png', alt: '야구장' },
  { id: 'glove', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], src: '/images/glove.png', alt: '야구 글러브와 공' },
  { id: 'economy', cells: [[2, 0], [0, 1], [1, 1], [2, 1]], src: '/images/economy.png', alt: '경제 신문' },
  { id: 'lightstick', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], src: '/images/lightstick.png', alt: '콘서트 응원봉' },
  { id: 'chart', cells: [[0, 0], [1, 0], [2, 0], [0, 1]], src: '/images/chart.png', alt: '주식 차트' },
  { id: 'ai', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], src: '/images/ai.png', alt: 'AI 공부' },
  { id: 'game', cells: [[2, 0], [0, 1], [1, 1], [2, 1]], src: '/images/game.png', alt: '게임' },
  { id: 'concert', cells: [[0, 0], [1, 0], [2, 0], [0, 1]], src: '/images/concert.png', alt: '콘서트' },
]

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
    return `calc(${(x / w) * 100}% + ${inX * GAP_PX}px) calc(${(y / h) * 100}% + ${inY * GAP_PX}px)`
  })
  return `polygon(${points.join(', ')})`
}

// clip-path: path() only accepts pixels, so corners are rounded against the measured size.
function toRoundedClipPath({ outline, w, h }: Shape, width: number, height: number) {
  const dirs = insetDirections(outline)
  const pts = outline.map(([x, y], i): Point => [
    (x / w) * width + dirs[i][0] * GAP_PX,
    (y / h) * height + dirs[i][1] * GAP_PX,
  ])
  const n = pts.length
  const fmt = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`
  let d = ''
  pts.forEach((cur, i) => {
    const prev = pts[(i - 1 + n) % n]
    const next = pts[(i + 1) % n]
    const lenIn = Math.hypot(cur[0] - prev[0], cur[1] - prev[1])
    const lenOut = Math.hypot(next[0] - cur[0], next[1] - cur[1])
    const r = Math.min(CORNER_RADIUS_PX, lenIn / 2, lenOut / 2)
    const before: Point = [cur[0] - ((cur[0] - prev[0]) / lenIn) * r, cur[1] - ((cur[1] - prev[1]) / lenIn) * r]
    const after: Point = [cur[0] + ((next[0] - cur[0]) / lenOut) * r, cur[1] + ((next[1] - cur[1]) / lenOut) * r]
    d += `${i === 0 ? 'M' : 'L'} ${fmt(before)} Q ${fmt(cur)} ${fmt(after)} `
  })
  return `path('${d}Z')`
}

function RoundedShape({ shape, className, children }: { shape: Shape; className: string; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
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

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const initialShape = toShape(pieceSpecs[0].cells)

export function InterestStack() {
  const [board, setBoard] = useState(emptyBoard)
  const [landed, setLanded] = useState<LandedPiece[]>([])
  const [index, setIndex] = useState(0)
  const [shape, setShape] = useState<Shape>(initialShape)
  const [col, setCol] = useState(() => spawnCol(initialShape))
  const [status, setStatus] = useState<Status>('playing')
  const [fall, setFall] = useState<{ row: number; ms: number } | null>(null)
  const timer = useRef<number | null>(null)

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current)
  }, [])

  const spec = pieceSpecs[index]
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
    if (prefersReducedMotion()) {
      land(row)
      return
    }
    const ms = BASE_DROP_MS + (row + shape.h) * MS_PER_ROW
    setStatus('falling')
    setFall({ row, ms })
    timer.current = window.setTimeout(() => land(row), ms)
  }, [status, board, shape, col, land])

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

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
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
    action()
  }

  const statusText =
    status === 'over'
      ? '천장에 닿았어요'
      : status === 'won'
        ? '8개 모두 완성!'
        : `${index + 1} / ${pieceSpecs.length}`

  return (
    <aside className="stack-aside" aria-label="관심사 사진 테트리스">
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
        onKeyDown={handleKeyDown}
      >
        <div className="stack-field">
          <div className="stack-spawn" style={{ height: `${(SPAWN_ROWS / TOTAL_ROWS) * 100}%` }} aria-hidden="true">
            {status === 'playing' && <span className="stack-hint">아래 버튼으로 이동 · 회전</span>}
          </div>

          {landed.map((piece) => (
            <div key={piece.id} className="stack-piece is-landed" style={placement(piece.shape, piece.col, piece.row)}>
              <RoundedShape shape={piece.shape} className="stack-shape">
                <Image src={piece.src || '/placeholder.svg'} alt={piece.alt} fill sizes="320px" className="stack-img" />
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
                <Image src={spec.src || '/placeholder.svg'} alt={spec.alt} fill sizes="320px" className="stack-img" />
              </RoundedShape>
            </div>
          )}

          {(status === 'over' || status === 'won') && (
            <div className={`stack-overlay is-${status}`}>
              <p className="stack-overlay-title">{status === 'over' ? 'GAME OVER' : 'CLEAR'}</p>
              <p className="stack-overlay-text">
                {status === 'over'
                  ? `${landed.length - 1}개를 쌓았어요. 빈틈 없이 쌓아야 8개를 모두 볼 수 있어요.`
                  : '빈틈 없이 8개 사진을 모두 쌓았어요.'}
              </p>
              <button
                type="button"
                className="stack-replay"
                onClick={(e) => {
                  e.stopPropagation()
                  reset()
                }}
              >
                다시 하기
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="stack-controls">
        <button type="button" className="stack-ctrl" onClick={() => move(-1)} disabled={status !== 'playing'} aria-label="왼쪽으로 이동">
          <ArrowLeft aria-hidden="true" />
        </button>
        <button type="button" className="stack-ctrl" onClick={rotate} disabled={status !== 'playing'}>
          <RotateCw aria-hidden="true" />
          <span>회전</span>
        </button>
        <button type="button" className="stack-ctrl" onClick={() => move(1)} disabled={status !== 'playing'} aria-label="오른쪽으로 이동">
          <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" className="stack-ctrl is-primary" onClick={drop} disabled={status !== 'playing'}>
          <ArrowDown aria-hidden="true" />
          <span>떨어뜨리기</span>
        </button>
      </div>
      <p className="stack-keys">← → 이동 · ↑ 회전 · Space 떨어뜨리기</p>
    </aside>
  )
}
