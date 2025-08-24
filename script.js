
// Candy Rush — educational cluster slot demo (no real money).
// Mechanics inspired by cluster-pays games (e.g., Sugar Rush). Not affiliated with any brand.

const COLS = 7, ROWS = 7;
const SYMBOLS = [
  { id:0, name:"Strawberry", emoji:"🍓", base:2,  weight:18 },
  { id:1, name:"Lemon",      emoji:"🍋", base:2,  weight:18 },
  { id:2, name:"Blueberry",  emoji:"🫐", base:3,  weight:15 },
  { id:3, name:"Cotton",     emoji:"🍧", base:3,  weight:14 },
  { id:4, name:"Mint",       emoji:"🍃", base:4,  weight:12 },
  { id:5, name:"Grape",      emoji:"🍇", base:5,  weight:10 },
  { id:6, name:"Peach",      emoji:"🍑", base:6,  weight:8  },
];
const CLUSTER_MIN = 5;
const PESO = new Intl.NumberFormat('en-PH', { style:'currency', currency:'PHP', maximumFractionDigits:0 });

// State
let balance = 1000;
let bet = 10;
let board = [];           // [r][c] = symbol id
let mults = [];           // [r][c] = multiplier (starts at 1)
let spinning = false;
let auto = false;

// Elements
const grid = document.getElementById("grid");
const balanceEl = document.getElementById("balance");
const betEl = document.getElementById("bet");
const winEl = document.getElementById("win");
const spinBtn = document.getElementById("spinBtn");
const betUp = document.getElementById("betUp");
const betDown = document.getElementById("betDown");
const autoSpin = document.getElementById("autoSpin");
const resetBtn = document.getElementById("resetBtn");
const paytableEl = document.getElementById("paytable");
const logEl = document.getElementById("log");
const help = document.getElementById("help");
document.getElementById("helpBtn").addEventListener("click", ()=> help.showModal());
document.getElementById("closeHelp").addEventListener("click", ()=> help.close());

function log(line){ const p = document.createElement("div"); p.textContent = line; logEl.prepend(p); }

function randWeighted(){
  const sum = SYMBOLS.reduce((s,x)=> s + x.weight, 0);
  let r = Math.random() * sum;
  for(const s of SYMBOLS){
    if(r < s.weight) return s.id;
    r -= s.weight;
  }
  return SYMBOLS[0].id;
}

function emptyBoard(){
  board = Array.from({length: ROWS}, ()=> Array(COLS).fill(0));
  mults = Array.from({length: ROWS}, ()=> Array(COLS).fill(1));
}
function fillBoardRandom(){
  for(let r=0;r<ROWS;r++){
    for(let c=0;c<COLS;c++){
      board[r][c] = randWeighted();
    }
  }
}
function renderBoard(){
  grid.innerHTML = "";
  for(let r=0;r<ROWS;r++){
    for(let c=0;c<COLS;c++){
      const id = board[r][c];
      const s = SYMBOLS[id];
      const cell = document.createElement("div");
      cell.className = `candy c${id}`;
      cell.dataset.r = r; cell.dataset.c = c;
      cell.innerHTML = `<div>${s.emoji}</div><div class="mult">×${mults[r][c]}</div>`;
      grid.appendChild(cell);
    }
  }
}
function updateHud(){
  balanceEl.textContent = PESO.format(balance);
  betEl.textContent = PESO.format(bet);
}

function neighbors(r,c){
  const n = [];
  if(r>0) n.push([r-1,c]);
  if(r<ROWS-1) n.push([r+1,c]);
  if(c>0) n.push([r,c-1]);
  if(c<COLS-1) n.push([r,c+1]);
  return n;
}
function findClusters(){
  const seen = Array.from({length: ROWS}, ()=> Array(COLS).fill(false));
  const clusters = [];
  for(let r=0;r<ROWS;r++){
    for(let c=0;c<COLS;c++){
      if(seen[r][c]) continue;
      const id = board[r][c];
      const q = [[r,c]];
      const cur = [];
      seen[r][c] = true;
      while(q.length){
        const [rr,cc] = q.pop();
        cur.push([rr,cc]);
        for(const [nr,nc] of neighbors(rr,cc)){
          if(!seen[nr][nc] && board[nr][nc]===id){
            seen[nr][nc] = true; q.push([nr,nc]);
          }
        }
      }
      if(cur.length >= CLUSTER_MIN){
        clusters.push({ id, cells: cur });
      }
    }
  }
  return clusters;
}
function animateHide(cells){
  for(const [r,c] of cells){
    const ix = r*COLS + c;
    grid.children[ix].classList.add("hide");
  }
}
function applyGravity(){
  // For each column, collapse down non-null values and fill from top with new symbols
  for(let c=0;c<COLS;c++){
    let wr = ROWS-1;
    for(let r=ROWS-1;r>=0;r--){
      if(board[r][c] !== null){
        board[wr][c] = board[r][c];
        mults[wr][c] = mults[r][c];
        wr--;
      }
    }
    for(let r=wr;r>=0;r--){
      board[r][c] = randWeighted();
      // multipliers persist on cells; new cells have multiplier 1
      mults[r][c] = 1;
    }
  }
}
function payoutCluster(cluster){
  // Sum base value × multiplier for every cleared cell
  const base = SYMBOLS[cluster.id].base;
  let total = 0;
  for(const [r,c] of cluster.cells){
    total += base * mults[r][c];
  }
  return total;
}
function bumpMultipliers(cells){
  for(const [r,c] of cells){
    mults[r][c] = Math.min(mults[r][c] + 1, 128);
  }
}

async function doSpin(){
  if(spinning) return;
  if(balance < bet){ log("Not enough balance."); return; }
  spinning = true;
  spinBtn.disabled = true;
  autoSpin.disabled = true;
  betUp.disabled = true;
  betDown.disabled = true;

  // Pay for the spin
  balance -= bet; updateHud(); winEl.textContent = PESO.format(0);
  log(`Spin -${PESO.format(bet)} | balance ${PESO.format(balance)}`);

  // Fresh random board each spin, but multipliers reset to 1 at start
  emptyBoard();
  fillBoardRandom();
  renderBoard();

  let totalWin = 0;
  let step = 0;
  while(true){
    const clusters = findClusters();
    if(!clusters.length) break;

    // Highlight & compute win this step
    step++;
    let stepWin = 0;
    for(const cl of clusters){
      animateHide(cl.cells);
      // Add payout using current multipliers
      stepWin += payoutCluster(cl);
    }
    totalWin += stepWin;
    log(`Cascade ${step}: ${clusters.length} cluster(s) → +${PESO.format(stepWin)}`);

    // Increment multipliers where clusters hit
    bumpMultipliers(clusters.flatMap(cl=>cl.cells));

    // Wait a bit for the hide animation
    await wait(350);

    // Remove cells (set to null), then gravity & refill
    for(const cl of clusters){
      for(const [r,c] of cl.cells){
        board[r][c] = null;
        // Note: multiplier remains on the cell, it has already been incremented;
        // after gravity the multiplier follows the cell as it drops.
      }
    }
    applyGravity();
    renderBoard();
    await wait(150);
  }

  // Credit the total win
  if(totalWin>0){
    balance += totalWin;
    winEl.textContent = PESO.format(totalWin);
    log(`Win +${PESO.format(totalWin)} | balance ${PESO.format(balance)}`);
  }else{
    log("No win this spin.");
  }
  updateHud();

  spinning = false;
  spinBtn.disabled = false;
  autoSpin.disabled = false;
  betUp.disabled = false;
  betDown.disabled = false;

  if(auto && balance >= bet){
    await wait(400);
    doSpin();
  }
}

function wait(ms){ return new Promise(r=>setTimeout(r, ms)); }

// Events
spinBtn.addEventListener("click", doSpin);
betUp.addEventListener("click", ()=>{ bet = Math.min(bet+10, 1000); updateHud(); });
betDown.addEventListener("click", ()=>{ bet = Math.max(bet-10, 1); updateHud(); });
autoSpin.addEventListener("change", (e)=>{ auto = e.target.checked; if(auto && !spinning) doSpin(); });
resetBtn.addEventListener("click", ()=>{ balance = 1000; bet = 10; updateHud(); log("Reset balance."); });

// Paytable render
function renderPaytable(){
  const box = document.createElement("div");
  for(const s of SYMBOLS){
    const line = document.createElement("div");
    line.style.display="flex"; line.style.justifyContent="space-between"; line.style.margin="6px 0";
    line.innerHTML = `<span>${s.emoji} ${s.name}</span><span>Base: ₱${s.base}</span>`;
    box.appendChild(line);
  }
  paytableEl.appendChild(box);
}

// Init
emptyBoard();
fillBoardRandom();
renderBoard();
renderPaytable();
updateHud();
log("Welcome! This is a no-real-money educational demo.");
