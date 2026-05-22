const COLS = 10;
const ROWS = 20;
const MOSAIC_SRC = "/mosaic.png";
const CELL_H_MIN = 22;
const CELL_H_MAX = 48;
const UI_RESERVE_PX = 220;
const CELL_PAD = 2;

const COLORS = [
  null,
  "#00f0f0", // I
  "#f0f000", // O
  "#a000f0", // T
  "#00f000", // S
  "#f00000", // Z
  "#0000f0", // J
  "#f0a000", // L
];

// 4x4 matrices per piece type (1-7), rotation applied at runtime
const SHAPES = [
  null,
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  [
    [2, 2],
    [2, 2],
  ],
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ],
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ],
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ],
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ],
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ],
];

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const statusEl = document.getElementById("status");

let CELL_ASPECT = 1.5;
let CELL_W = 45;
let CELL_H = 30;
let board;
let boardTile;
let piece;
let score;
let gameOver;
let dropInterval = 800;
let lastDrop = 0;
let animId;

let mosaicImg = null;
let mosaicReady = false;
let mosaicCrop = null;

function computeMosaicCrop(img) {
  return {
    x: 0,
    y: 0,
    w: img.width,
    h: img.height,
    tileW: img.width / COLS,
    tileH: img.height / ROWS,
  };
}

function loadMosaic() {
  const img = new Image();
  img.onload = () => {
    mosaicImg = img;
    mosaicCrop = computeMosaicCrop(img);
    mosaicReady = true;
    CELL_ASPECT = img.width / COLS / (img.height / ROWS);
    resizeBoard();
    draw();
  };
  img.onerror = () => {
    mosaicReady = false;
  };
  img.src = MOSAIC_SRC;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function resizeBoard() {
  const maxW = window.innerWidth * 0.95;
  const maxH = (window.innerHeight - UI_RESERVE_PX) * 0.88;

  CELL_H = clamp(Math.floor(maxH / ROWS), CELL_H_MIN, CELL_H_MAX);
  CELL_W = CELL_H * CELL_ASPECT;

  if (COLS * CELL_W > maxW) {
    CELL_W = Math.floor(maxW / COLS);
    CELL_H = CELL_W / CELL_ASPECT;
  }

  canvas.width = COLS * CELL_W;
  canvas.height = ROWS * CELL_H;
}

let resizeTimer;
function onResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    resizeBoard();
    draw();
  }, 100);
}

function emptyBoardTiles() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function emptyBoard() {
  board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  boardTile = emptyBoardTiles();
  return board;
}

function rotateMatrix(matrix) {
  const n = matrix.length;
  const rotated = matrix.map((row, i) =>
    row.map((_, j) => matrix[n - 1 - j][i])
  );
  return rotated;
}

function flipMatrix(matrix) {
  return matrix.map((row) => [...row].reverse());
}

function getShape(type, rotation, flipped = false) {
  let shape = SHAPES[type].map((row) => [...row]);
  if (flipped) shape = flipMatrix(shape);
  for (let i = 0; i < rotation; i++) {
    shape = rotateMatrix(shape);
  }
  return shape;
}

function randomType() {
  return 1 + Math.floor(Math.random() * 7);
}

function spawnPiece() {
  const type = randomType();
  piece = {
    type,
    rotation: 0,
    flipped: false,
    row: 0,
    col: Math.floor((COLS - getShape(type, 0)[0].length) / 2),
  };
  if (collides(piece)) {
    gameOver = true;
    statusEl.classList.remove("hidden");
  }
}

function collides(p, offsetRow = 0, offsetCol = 0, rot = p.rotation, flipped = p.flipped) {
  const shape = getShape(p.type, rot, flipped);
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const br = p.row + r + offsetRow;
      const bc = p.col + c + offsetCol;
      if (bc < 0 || bc >= COLS || br >= ROWS) return true;
      if (br >= 0 && board[br][bc]) return true;
    }
  }
  return false;
}

function merge() {
  const shape = getShape(piece.type, piece.rotation, piece.flipped);
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const br = piece.row + r;
      const bc = piece.col + c;
      if (br >= 0) {
        board[br][bc] = shape[r][c];
        boardTile[br][bc] = { srcCol: bc, srcRow: br };
      }
    }
  }
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every((cell) => cell !== 0)) {
      board.splice(r, 1);
      boardTile.splice(r, 1);
      board.unshift(Array(COLS).fill(0));
      boardTile.unshift(Array(COLS).fill(null));
      cleared++;
      r++;
    }
  }
  if (cleared > 0) {
    score += 100 * Math.pow(2, cleared - 1);
    scoreEl.textContent = score;
    dropInterval = Math.max(150, 800 - Math.floor(score / 500) * 50);
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawnPiece();
}

function moveDown() {
  if (gameOver) return;
  if (!collides(piece, 1, 0)) {
    piece.row++;
    return true;
  }
  lockPiece();
  return false;
}

function moveHorizontal(dir) {
  if (gameOver) return;
  if (!collides(piece, 0, dir)) piece.col += dir;
}

function tryTransform(nextRot, nextFlipped) {
  const kicks = [0, -1, 1];
  for (const kick of kicks) {
    if (!collides(piece, 0, kick, nextRot, nextFlipped)) {
      piece.col += kick;
      piece.rotation = nextRot;
      piece.flipped = nextFlipped;
      return true;
    }
  }
  return false;
}

function rotate(dir) {
  if (gameOver) return;
  const nextRot = (piece.rotation + dir + 4) % 4;
  tryTransform(nextRot, piece.flipped);
}

function flipPiece() {
  if (gameOver) return;
  tryTransform(piece.rotation, !piece.flipped);
}

function hardDrop() {
  if (gameOver) return;
  while (moveDown()) {}
}

function cellRect(x, y) {
  const pad = CELL_PAD / 2;
  return {
    dx: x * CELL_W + pad,
    dy: y * CELL_H + pad,
    dw: CELL_W - CELL_PAD,
    dh: CELL_H - CELL_PAD,
  };
}

function drawActiveCell(x, y, colorIndex) {
  const { dx, dy, dw, dh } = cellRect(x, y);
  ctx.fillStyle = COLORS[colorIndex];
  ctx.fillRect(dx, dy, dw, dh);
}

function drawLockedCell(x, y, colorIndex) {
  const tile = boardTile[y][x];
  const { dx, dy, dw, dh } = cellRect(x, y);

  if (mosaicReady && tile && mosaicCrop) {
    const sx = mosaicCrop.x + tile.srcCol * mosaicCrop.tileW;
    const sy = mosaicCrop.y + tile.srcRow * mosaicCrop.tileH;
    ctx.drawImage(
      mosaicImg,
      sx,
      sy,
      mosaicCrop.tileW,
      mosaicCrop.tileH,
      dx,
      dy,
      dw,
      dh
    );
    return;
  }

  ctx.fillStyle = COLORS[colorIndex];
  ctx.fillRect(dx, dy, dw, dh);
}

function draw() {
  ctx.fillStyle = "#0f0f1a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#2a2a3a";
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.strokeRect(c * CELL_W, r * CELL_H, CELL_W, CELL_H);
      if (board[r][c]) drawLockedCell(c, r, board[r][c]);
    }
  }

  if (piece && !gameOver) {
    const shape = getShape(piece.type, piece.rotation, piece.flipped);
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const br = piece.row + r;
        const bc = piece.col + c;
        if (br >= 0) drawActiveCell(bc, br, shape[r][c]);
      }
    }
  }
}

function tick(timestamp) {
  if (!gameOver && timestamp - lastDrop >= dropInterval) {
    moveDown();
    lastDrop = timestamp;
  }
  draw();
  animId = requestAnimationFrame(tick);
}

function restart() {
  cancelAnimationFrame(animId);
  emptyBoard();
  score = 0;
  gameOver = false;
  dropInterval = 800;
  lastDrop = 0;
  scoreEl.textContent = "0";
  statusEl.classList.add("hidden");
  spawnPiece();
  animId = requestAnimationFrame(tick);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "r" || e.key === "R") {
    restart();
    return;
  }
  if (gameOver) return;

  switch (e.key) {
    case "ArrowLeft":
      e.preventDefault();
      moveHorizontal(-1);
      break;
    case "ArrowRight":
      e.preventDefault();
      moveHorizontal(1);
      break;
    case "ArrowDown":
      e.preventDefault();
      moveDown();
      lastDrop = performance.now();
      break;
    case "ArrowUp":
    case "x":
    case "X":
      e.preventDefault();
      rotate(1);
      break;
    case "z":
    case "Z":
      e.preventDefault();
      rotate(-1);
      break;
    case " ":
      e.preventDefault();
      hardDrop();
      break;
    case "f":
    case "F":
      e.preventDefault();
      flipPiece();
      break;
  }
});

document.getElementById("flip-btn").addEventListener("click", flipPiece);

resizeBoard();
loadMosaic();
window.addEventListener("resize", onResize);
restart();
