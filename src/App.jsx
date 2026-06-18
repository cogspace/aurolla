import { useMemo, useState } from "react";

const TARGET = 15;
const MIN_POOL = 0;
const MAX_POOL = 20;
const DEFAULT_POOL = 4;
const ROLL_DELAYS = [55, 65, 75, 85, 95, 105, 115, 125, 135];
const SETTLE_DELAY = 105;

function createBaseDice(poolSize) {
  const wholeDice = Math.floor(poolSize);
  const hasHalfDie = poolSize % 1 !== 0;
  const dice = Array.from({ length: wholeDice }, (_, index) => ({
    id: `base-${index}`,
    sides: 6,
    value: 1,
    state: "",
    isExtra: false,
    animation: null
  }));

  if (hasHalfDie) {
    dice.push({
      id: "base-half",
      sides: 3,
      value: 1,
      state: "",
      isExtra: false,
      animation: null
    });
  }

  return dice;
}

function rollDie(sides) {
  return Math.floor(Math.random() * sides) + 1;
}

function randomMotion() {
  const xDirection = Math.random() < 0.5 ? 1 : -1;
  const yDirection = Math.random() < 0.5 ? 1 : -1;
  const xDistance = 2 + Math.floor(Math.random() * 4);
  const yDistance = 2 + Math.floor(Math.random() * 4);
  const settleX = 1 + Math.floor(Math.random() * 3);
  const settleY = 1 + Math.floor(Math.random() * 4);
  const rotation = (Math.random() < 0.5 ? 1 : -1) * (2 + Math.floor(Math.random() * 5));
  const settleRotation = rotation * -0.35;
  const peakOffset = 35 + Math.floor(Math.random() * 25);
  const settleOffset = Math.min(86, peakOffset + 18 + Math.floor(Math.random() * 14));
  const duration = 65 + Math.floor(Math.random() * 35);

  return {
    id: `${Date.now()}-${Math.random()}`,
    x: xDirection * xDistance,
    y: yDirection * yDistance,
    settleX: xDirection * -settleX,
    settleY: yDirection * -settleY,
    rotation,
    settleRotation,
    peakOffset,
    settleOffset,
    duration
  };
}

function formatPoolSize(poolSize) {
  return poolSize % 1 === 0 ? String(poolSize) : `${Math.floor(poolSize)}½`;
}

function getFailureOutcome(total) {
  if (total >= 13) return { label: "Near Miss", range: "13-14" };
  if (total >= 10) return { label: "Solid Miss", range: "10-12" };
  if (total >= 5) return { label: "Severe Miss", range: "5-9" };
  return { label: "Disastrous Miss", range: "1-4" };
}

function getSuccessOutcome(margin) {
  const outcomes = ["Fair", "Good", "Great", "Superb", "Fantastic", "Epic", "Legendary"];
  return outcomes[Math.min(margin, outcomes.length - 1)];
}

function evaluateRoll(rolls) {
  const displayDice = rolls.map((die) => ({
    ...die,
    state: "",
    animation: null
  }));
  const sorted = displayDice
    .map((die, originalIndex) => ({ ...die, originalIndex }))
    .sort((a, b) => {
      if (b.value !== a.value) return b.value - a.value;
      return b.sides - a.sides;
    });
  const total = sorted.reduce((sum, die) => sum + die.value, 0);

  if (total < TARGET) {
    const failureOutcome = getFailureOutcome(total);
    return {
      success: false,
      total,
      outcome: failureOutcome.label,
      range: failureOutcome.range,
      sortedValues: sorted.map((die) => die.value),
      dice: displayDice.map((die) => ({ ...die, state: "failure" })),
      used: sorted.length,
      leftover: 0
    };
  }

  let runningTotal = 0;
  let used = 0;

  sorted.forEach((die) => {
    if (runningTotal < TARGET) {
      runningTotal += die.value;
      displayDice[die.originalIndex].state = "used";
      used += 1;
    } else {
      displayDice[die.originalIndex].state = "margin";
    }
  });

  const margin = sorted.length - used;

  return {
    success: true,
    total,
    scoringTotal: runningTotal,
    margin,
    outcome: getSuccessOutcome(margin),
    sortedValues: sorted.map((die) => die.value),
    dice: displayDice,
    used,
    leftover: margin
  };
}

function orderDiceForDisplay(dice) {
  return dice.filter((die) => !die.isExtra).concat(dice.filter((die) => die.isExtra));
}

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export default function App() {
  const [poolSize, setPoolSize] = useState(DEFAULT_POOL);
  const [dice, setDice] = useState(() => createBaseDice(DEFAULT_POOL));
  const [isRolling, setIsRolling] = useState(false);
  const [hasRolled, setHasRolled] = useState(false);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("ready");
  const poolLabel = `${formatPoolSize(poolSize)}${poolSize === 1 ? " die" : " dice"}`;

  const groupedDice = useMemo(() => {
    const base = dice.filter((die) => !die.isExtra);
    const extra = dice.filter((die) => die.isExtra);
    return { base, extra };
  }, [dice]);

  function resetPool(nextPoolSize) {
    setPoolSize(nextPoolSize);
    setDice(createBaseDice(nextPoolSize));
    setHasRolled(false);
    setResult(null);
    setStatus("ready");
  }

  async function rollPool() {
    setIsRolling(true);
    setResult(null);
    setStatus("rolling");

    let rollingDice = createBaseDice(poolSize);

    for (const delay of ROLL_DELAYS) {
      rollingDice = rollingDice.map((die) => ({
        ...die,
        value: rollDie(die.sides),
        state: "",
        animation: randomMotion()
      }));
      setDice(rollingDice);
      await sleep(delay);
    }

    await sleep(SETTLE_DELAY);
    const evaluation = evaluateRoll(rollingDice);
    setDice(orderDiceForDisplay(evaluation.dice));
    setResult(evaluation);
    setHasRolled(true);
    setIsRolling(false);
    setStatus("settled");
  }

  async function rollExtraDie() {
    if (!hasRolled || isRolling) return;

    setIsRolling(true);
    setResult(null);
    setStatus("extra");

    let baseDice = dice.map((die) => ({ ...die, state: "", animation: null }));
    let extraDie = {
      id: `extra-${Date.now()}`,
      sides: 6,
      value: 1,
      state: "",
      isExtra: true,
      animation: null
    };
    let rollingDice = baseDice.concat(extraDie);

    for (const delay of ROLL_DELAYS) {
      extraDie = {
        ...extraDie,
        value: rollDie(extraDie.sides),
        animation: randomMotion()
      };
      rollingDice = baseDice.concat(extraDie);
      setDice(rollingDice);
      await sleep(delay);
    }

    await sleep(SETTLE_DELAY);
    const evaluation = evaluateRoll(rollingDice);
    setDice(orderDiceForDisplay(evaluation.dice));
    setResult(evaluation);
    setHasRolled(true);
    setIsRolling(false);
    setStatus("settled");
  }

  const canRoll = !isRolling && poolSize > 0;

  return (
    <main className="app-shell">
      <section className="roller" aria-labelledby="roller-title">
        <header className="roller-header">
          <h1 id="roller-title">Dice Pool Roller</h1>
          <div className="target-badge" aria-label={`Target number ${TARGET}`}>
            <span>Target</span>
            <strong>{TARGET}</strong>
          </div>
        </header>

        <div className="roller-body">
          <div className="controls">
            <div className="pool-control" aria-label="Dice pool size">
              <button
                type="button"
                onClick={() => resetPool(Math.max(MIN_POOL, poolSize - 0.5))}
                disabled={isRolling || poolSize <= MIN_POOL}
                aria-label="Remove half a die"
              >
                -
              </button>
              <div className="pool-readout">{poolLabel}</div>
              <button
                type="button"
                onClick={() => resetPool(Math.min(MAX_POOL, poolSize + 0.5))}
                disabled={isRolling || poolSize >= MAX_POOL}
                aria-label="Add half a die"
              >
                +
              </button>
            </div>

            <button type="button" className="roll-button" onClick={rollPool} disabled={!canRoll}>
              Roll Pool
            </button>
          </div>

          <DiceRow groupedDice={groupedDice} hasRolled={hasRolled} isRolling={isRolling} onRollExtra={rollExtraDie} />

          <ResultPanel result={result} status={status} />
        </div>
      </section>
    </main>
  );
}

function DiceRow({ groupedDice, hasRolled, isRolling, onRollExtra }) {
  const showExtraLane = hasRolled;

  return (
    <div className="dice-area" aria-live="polite">
      {groupedDice.base.length === 0 && !showExtraLane ? (
        <div className="empty-pool">No dice in the pool.</div>
      ) : (
        groupedDice.base.map((die) => <Die key={getDieRenderKey(die)} die={die} />)
      )}

      {showExtraLane && <div className="dice-divider" aria-hidden="true" />}

      {groupedDice.extra.map((die) => (
        <Die key={getDieRenderKey(die)} die={die} />
      ))}

      {showExtraLane && (
        <button type="button" className="extra-die-button" onClick={onRollExtra} disabled={isRolling} aria-label="Roll one additional die">
          +1d
        </button>
      )}
    </div>
  );
}

function getDieRenderKey(die) {
  return die.animation ? `${die.id}-${die.animation.id}` : die.id;
}

function Die({ die }) {
  const style = die.animation
    ? {
        "--x": `${die.animation.x}px`,
        "--y": `${die.animation.y}px`,
        "--settle-x": `${die.animation.settleX}px`,
        "--settle-y": `${die.animation.settleY}px`,
        "--rotation": `${die.animation.rotation}deg`,
        "--settle-rotation": `${die.animation.settleRotation}deg`,
        "--peak-offset": `${die.animation.peakOffset}%`,
        "--settle-offset": `${die.animation.settleOffset}%`,
        "--duration": `${die.animation.duration}ms`
      }
    : undefined;

  return (
    <div className={["die", die.sides === 3 ? "d3" : "", die.state, die.animation ? "rolling" : ""].filter(Boolean).join(" ")} style={style}>
      {die.value}
      {die.sides === 3 && <span className="die-label">½d</span>}
    </div>
  );
}

function ResultPanel({ result, status }) {
  if (!result) {
    const rolling = status === "rolling" || status === "extra";

    return (
      <div className="result-panel">
        <div className="result-title">{rolling ? (status === "extra" ? "Rolling one more die..." : "Rolling...") : "Ready to roll"}</div>
        <div className="result-detail">
          {rolling ? (status === "extra" ? "The original dice stay fixed while the new die settles." : "The pool is settling.") : "Use + or - to adjust the pool in half-die steps, then roll."}
        </div>
      </div>
    );
  }

  return (
    <div className={`result-panel ${result.success ? "success" : "failure"}`}>
      <div className={`result-title ${result.success ? "success" : "failure"}`}>
        {result.success ? `Success: MoS ${result.margin} - ${result.outcome}` : `Failure: ${result.outcome}`}
      </div>
      <div className="result-detail">
        {result.success
          ? `${result.used} dice reached ${result.scoringTotal}. ${result.leftover} dice remain as margin.`
          : `The full pool totals ${result.total}, which falls in the ${result.range} range.`}
      </div>
      <div className="breakdown">
        <div>
          <b>Scoring order:</b> {result.sortedValues.join(", ")}
        </div>
        {result.success ? (
          <>
            <div>
              <b>Scoring dice:</b> {result.used} dice
            </div>
            <div>
              <b>Margin dice:</b> {result.leftover} dice
            </div>
          </>
        ) : (
          <div>
            <b>Outcome range:</b> {result.range}
          </div>
        )}
      </div>
    </div>
  );
}
