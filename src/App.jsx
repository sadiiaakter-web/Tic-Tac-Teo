
import { useEffect, useState } from "react";
import "./App.css";

// Get board settings for each difficulty
function getSettings(level) {
  return level === "Hard"
    ? { size: 5, winLength: 4 }
    : { size: 3, winLength: 3 };
}

// Generate all possible winning combinations
function getWinningLines(size, winLength) {
  const lines = [];

  // Horizontal lines
  for (let row = 0; row < size; row++) {
    for (let col = 0; col <= size - winLength; col++) {
      const line = [];
      for (let i = 0; i < winLength; i++) {
        line.push(row * size + col + i);
      }
      lines.push(line);
    }
  }

  // Vertical lines
  for (let row = 0; row <= size - winLength; row++) {
    for (let col = 0; col < size; col++) {
      const line = [];
      for (let i = 0; i < winLength; i++) {
        line.push((row + i) * size + col);
      }
      lines.push(line);
    }
  }

  // Diagonal lines
  for (let row = 0; row <= size - winLength; row++) {
    for (let col = 0; col <= size - winLength; col++) {
      const downRight = [];
      const downLeft = [];

      for (let i = 0; i < winLength; i++) {
        downRight.push((row + i) * size + col + i);
        downLeft.push((row + i) * size + col + winLength - 1 - i);
      }

      lines.push(downRight, downLeft);
    }
  }

  return lines;
}

// Find the winner
function calculateWinner(squares, size, winLength) {
  const lines = getWinningLines(size, winLength);

  for (const line of lines) {
    const first = squares[line[0]];

    if (
      first &&
      line.every(index => squares[index] === first)
    ) {
      return { player: first, line };
    }
  }

  return null;
}

// Find an immediate winning or blocking move
function findWinningMove(board, player, size, winLength) {
  const lines = getWinningLines(size, winLength);

  for (const line of lines) {
    const playerCells = line.filter(index => board[index] === player);
    const emptyCells = line.filter(index => !board[index]);

    if (
      playerCells.length === winLength - 1 &&
      emptyCells.length === 1
    ) {
      return emptyCells[0];
    }
  }

  return -1;
}

// Evaluate a board position for Hard mode
function evaluatePosition(board, size, winLength) {
  const lines = getWinningLines(size, winLength);
  let score = 0;

  for (const line of lines) {
    const computerCount = line.filter(i => board[i] === "O").length;
    const playerCount = line.filter(i => board[i] === "X").length;

    if (playerCount === 0) {
      score += Math.pow(5, computerCount);
    }

    if (computerCount === 0) {
      score -= Math.pow(5, playerCount);
    }
  }

  return score;
}

// Calculate the computer's move
function getComputerMove(board, level, size, winLength) {
  const empty = board
    .map((value, index) => (value ? -1 : index))
    .filter(index => index !== -1);

  if (!empty.length) return -1;

  // Normal mode: choose a random empty square
  if (level === "Normal") {
    return empty[Math.floor(Math.random() * empty.length)];
  }

  // Take a winning move if available
  const win = findWinningMove(board, "O", size, winLength);
  if (win !== -1) return win;

  // Find an opponent's winning move
  const block = findWinningMove(board, "X", size, winLength);

  // Medium mode: block most threats and prefer the center
  if (level === "Medium") {
    if (block !== -1 && Math.random() > 0.15) {
      return block;
    }

    const center = Math.floor(size * size / 2);

    if (!board[center] && Math.random() > 0.3) {
      return center;
    }

    return empty[Math.floor(Math.random() * empty.length)];
  }

  // Hard mode: block the opponent first
  if (block !== -1) return block;

  // Choose the move with the best heuristic score
  let bestScore = -Infinity;
  let bestMoves = [];

  empty.forEach(index => {
    const testBoard = board.slice();
    testBoard[index] = "O";

    const score = evaluatePosition(testBoard, size, winLength);

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [index];
    } else if (score === bestScore) {
      bestMoves.push(index);
    }
  });

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

// Individual board square
function Square({ value, onSquareClick, winning, locked }) {
  return (
    <button
      className={`square ${
        value ? `square-${value.toLowerCase()}` : ""
      } ${winning ? "winning" : ""}`}
      onClick={onSquareClick}
      disabled={Boolean(value) || locked}
    >
      {value}
    </button>
  );
}

// Game board
function Board({
  squares,
  xIsNext,
  onPlay,
  winningLine,
  locked,
  size,
  winLength
}) {
  function handleClick(index) {
    if (
      squares[index] ||
      locked ||
      calculateWinner(squares, size, winLength)
    ) {
      return;
    }

    const nextSquares = squares.slice();
    nextSquares[index] = xIsNext ? "X" : "O";

    onPlay(nextSquares);
  }

  return (
    <div
      className={`board ${size === 5 ? "board-hard" : ""}`}
      style={{
        gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`
      }}
    >
      {squares.map((value, index) => (
        <Square
          key={index}
          value={value}
          onSquareClick={() => handleClick(index)}
          winning={winningLine?.includes(index)}
          locked={locked}
        />
      ))}
    </div>
  );
}

// Main game component
function Game() {
  const [mode, setMode] = useState("");
  const [level, setLevel] = useState("Medium");

  const { size, winLength } = getSettings(level);

  const [history, setHistory] = useState([
    Array(9).fill(null)
  ]);

  const [currentMove, setCurrentMove] = useState(0);

  const [scores, setScores] = useState({
    X: 0,
    O: 0,
    draw: 0
  });

  const [roundFinished, setRoundFinished] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const currentSquares = history[currentMove];
  const xIsNext = currentMove % 2 === 0;

  const result = calculateWinner(currentSquares, size, winLength);
  const isDraw = !result && currentSquares.every(Boolean);
  const gameOver = Boolean(result || isDraw);

  // Start a new game
  function startGame(selectedMode) {
    setMode(selectedMode);
    resetRound();
  }

  // Reset the current round
  function resetRound() {
    setHistory([Array(size * size).fill(null)]);
    setCurrentMove(0);
    setRoundFinished(false);
  }

  // Play a move and update history
  function handlePlay(nextSquares) {
    const nextHistory = [
      ...history.slice(0, currentMove + 1),
      nextSquares
    ];

    setHistory(nextHistory);
    setCurrentMove(nextHistory.length - 1);

    // Play a short sound effect
    if (soundOn) {
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;

        if (Audio) {
          const audio = new Audio();
          const oscillator = audio.createOscillator();
          const gain = audio.createGain();

          oscillator.frequency.value = 520;
          gain.gain.value = 0.04;

          oscillator.connect(gain);
          gain.connect(audio.destination);

          oscillator.start();
          oscillator.stop(audio.currentTime + 0.12);

          oscillator.onended = () => audio.close();
        }
      } catch {
        // Continue the game if audio is unavailable
      }
    }
  }

  // Return to a previous move
  function jumpTo(move) {
    setCurrentMove(move);
    setRoundFinished(false);
  }

  // Check whether it is the computer's turn
  const computerTurn =
    mode === "computer" &&
    !xIsNext &&
    !gameOver &&
    currentMove === history.length - 1;

  // Handle the computer's move
  useEffect(() => {
    if (!computerTurn) return;

    const timer = setTimeout(() => {
      const index = getComputerMove(
        currentSquares,
        level,
        size,
        winLength
      );

      if (index !== -1) {
        const nextSquares = currentSquares.slice();
        nextSquares[index] = "O";

        handlePlay(nextSquares);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [computerTurn, currentMove, level, size, winLength]);

  // Update the score when the round ends
  useEffect(() => {
    if (!gameOver || roundFinished) return;
    if (currentMove !== history.length - 1) return;

    setRoundFinished(true);

    if (result) {
      setScores(previous => ({
        ...previous,
        [result.player]: previous[result.player] + 1
      }));
    } else {
      setScores(previous => ({
        ...previous,
        draw: previous.draw + 1
      }));
    }
  }, [gameOver, roundFinished, currentMove, history.length]);

  const status = result
    ? `${result.player} WINS!`
    : isDraw
      ? "IT'S A DRAW!"
      : computerTurn
        ? "COMPUTER IS THINKING..."
        : `PLAYER ${xIsNext ? "X" : "O"}'S TURN`;

  // Main menu
  if (!mode) {
    return (
      <main className="app">
        <section className="menu-card">
          <div className="logo">✦</div>

          <p className="eyebrow">
            ARCADE • STRATEGY • FUN
          </p>

          <h1>
             <span>TIC-TAC-TOE</span>
          </h1>

          <p className="subtitle">
            A classic game with a futuristic twist.
          </p>

          <div className="mode-grid">
            <button
              className="mode-card computer-card"
              onClick={() => startGame("computer")}
            >
              <span>◈</span>
              <strong>VS COMPUTER</strong>
              <small>Challenge the AI</small>
            </button>

            <button
              className="mode-card friend-card"
              onClick={() => startGame("friend")}
            >
              <span>✦</span>
              <strong>PLAY WITH FRIEND</strong>
              <small>Two players · One device</small>
            </button>
          </div>
        </section>
      </main>
    );
  }

  // Create the move history list
  const moves = history.map((board, move) => {
    let label = move === 0 ? "Game start" : `Move ${move}`;

    if (move > 0) {
      const previous = history[move - 1];
      const index = board.findIndex(
        (cell, i) => cell !== previous[i]
      );

      label += ` · ${board[index]} · Box ${index + 1}`;
    }

    return { move, label };
  });

  return (
    <main className="app">
      <div className="game-shell">

        <header className="topbar">
          <button
            className="back-button"
            onClick={() => setMode("")}
          >
            ← MENU
          </button>

          <h2>✦ TIC-TAC-TOE</h2>

          <button
            className="sound-button"
            onClick={() => setSoundOn(!soundOn)}
          >
            {soundOn ? "♫ SOUND" : "♪ SOUND OFF"}
          </button>
        </header>

        <section className="intro">
          <p className="eyebrow">THE BATTLE BEGINS</p>

          <h1>
            MAKE YOUR <span>MOVE.</span>
          </h1>

          <p>
            {mode === "computer"
              ? "You are X · Computer is O"
              : "Player X vs Player O"}
          </p>
        </section>

        {mode === "computer" && (
          <section className="difficulty-panel">
            <p className="eyebrow">SELECT DIFFICULTY</p>

            <div className="difficulty-options">
              {["Normal", "Medium", "Hard"].map(item => (
                <button
                  key={item}
                  className={`difficulty-button ${
                    level === item ? "selected" : ""
                  }`}
                  onClick={() => {
                    setLevel(item);

                    const newSize =
                      item === "Hard" ? 5 : 3;

                    setHistory([
                      Array(newSize * newSize).fill(null)
                    ]);

                    setCurrentMove(0);
                    setRoundFinished(false);
                  }}
                >
                  {item === "Normal"
                    ? "☘"
                    : item === "Medium"
                      ? "◈"
                      : "♛"}

                  <strong>{item}</strong>

                  <small>
                    {item === "Normal"
                      ? "Easy"
                      : item === "Medium"
                        ? "Balanced"
                        : "Expert"}
                  </small>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="score-row">
          <div className="score-card score-x">
            <span>X</span>
            <small>PLAYER X</small>
            <strong>{scores.X}</strong>
          </div>

          <div className="score-card">
            <span>＝</span>
            <small>DRAWS</small>
            <strong>{scores.draw}</strong>
          </div>

          <div className="score-card score-o">
            <span>O</span>

            <small>
              {mode === "computer" ? "COMPUTER" : "PLAYER O"}
            </small>

            <strong>{scores.O}</strong>
          </div>
        </section>

        <section className="play-layout">
          <div className="board-panel">

            <div className="status">
              {status}
            </div>

            <Board
              squares={currentSquares}
              xIsNext={xIsNext}
              onPlay={handlePlay}
              winningLine={result?.line}
              locked={gameOver || computerTurn}
              size={size}
              winLength={winLength}
            />

            {gameOver && (
              <p className="result-message">
                {result
                  ? `✦ ${result.player} IS THE WINNER! ✦`
                  : "✧ IT'S A DRAW! ✧"}
              </p>
            )}

            <div className="board-actions">
              <button
                className="primary-button"
                onClick={resetRound}
              >
                ↻ NEW ROUND
              </button>

              <button
                className="secondary-button"
                onClick={() => {
                  setScores({ X: 0, O: 0, draw: 0 });
                  resetRound();
                }}
              >
                RESET SCORES
              </button>
            </div>
          </div>

          <aside className="history-panel">
            <h2>Move History</h2>

            {moves.map(({ move, label }) => (
              <button
                key={move}
                className={`history-item ${
                  currentMove === move ? "current" : ""
                }`}
                onClick={() => jumpTo(move)}
              >
                {label}
                {currentMove === move ? " ← NOW" : ""}
              </button>
            ))}

            <p className="history-note">
              Select a move to travel back in time.
            </p>
          </aside>
        </section>

        <footer>
          BUILT TO PLAY · DESIGNED TO GLOW ✦
        </footer>
      </div>
    </main>
  );
}

// Export the main application
export default function App() {
  return <Game />;
}
