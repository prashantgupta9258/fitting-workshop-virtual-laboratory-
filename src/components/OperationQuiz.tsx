import React, { useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { TenOperationId } from '../config/tenOperationsConfig';

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const OPERATION_COMMON_MISTAKES: Partial<Record<TenOperationId, string[]>> = {
  steel_rule: [
    'Starting measurement from a worn corner instead of aligning the 0 mm mark flush on the datum edge.',
    'Reading the scale at an angle (parallax error) instead of looking straight above.',
    'Tilting the steel rule off the flat workpiece surface while marking.',
  ],
  surface_marking: [
    'Applying marking blue over dust, oil, or unremoved burrs — causes poor adhesion and uneven coating.',
    'Coating too thickly — flakes off during scribing and leaves blurry double edges.',
    'Scribing before the dye dries matte — smears the layout line.',
  ],
  scriber: [
    'Scribing back and forth multiple times (double scribing) instead of one clean steady stroke.',
    'Holding the scriber strictly vertical or leaning away from the rule — causes tip wobble and jumps.',
    'Not holding the rule firmly, allowing the straightedge to slip mid-stroke.',
  ],
  try_square: [
    'Not pressing the try square stock flush against the datum edge — introduces angular error.',
    'Resting the stock on burrs or chips so the blade tilts away from 90°.',
    'Dragging or striking the blade edge against hard surfaces, ruining calibration.',
  ],
  divider: [
    'Swinging the arc without a light centre-punch indentation — pivot leg slips off centre.',
    'Setting radius roughly by eye instead of matching exact graduations on the steel rule.',
    'Pressing too hard on one leg — bends the divider legs and shifts the radius mid-sweep.',
  ],
  v_block: [
    'Seating a round bar on a dirty or burred V-groove, causing wobble and tilt.',
    'Under-clamping allows the shaft to slip during scribing.',
    'Over-torquing the U-clamp can mar the surface or deform thin-walled tubing.',
  ],
  centre_finding: [
    'Forgetting to rotate a full 90° four times — fails to form a closed square around the centre.',
    'Moving the surface gauge scriber height between rotations.',
    'Punching before drawing both intersecting diagonals of the small square.',
  ],
  drawing_interpretation: [
    'Reading dimensions without confirming the units (mm vs inch) or scale in the title block.',
    'Starting layout from the wrong edge instead of the designated primary datum.',
    'Missing projection views or hidden-line features before marking.',
  ],
  layout: [
    'Skipping the datum lines and measuring each hole cumulatively (stacking error).',
    'Punching hole centres before double-checking the outline and coordinates.',
    'Using worn or unbacked support instead of an anvil block during punching.',
  ],
  marking_instruments: [
    'Using precision marking tools as pry bars, scrapers, or hammers.',
    'Leaving sharp scriber/divider tips exposed without guards.',
    'Skipping cleaning and light oiling before storage, causing rust.',
  ],
};

export const OPERATION_QUIZZES: Partial<Record<TenOperationId, QuizQuestion[]>> = {
  steel_rule: [
    {
      id: 'sr1',
      question: 'Which mark on the steel rule must sit flush with the datum edge?',
      options: ['0 mm mark', '10 mm mark', 'Middle of the rule', 'Back edge of the rule'],
      correctIndex: 0,
      explanation: 'Aligning the 0 mm mark flush with the datum edge gives a true direct reading.',
    },
    {
      id: 'sr2',
      question: 'Why should you look straight above (90°) when reading a steel rule?',
      options: ['To keep the rule warm', 'To avoid parallax error', 'To bend the workpiece', 'To enlarge the scale'],
      correctIndex: 1,
      explanation: 'Viewing from an angle introduces parallax error and shifts the apparent reading.',
    },
    {
      id: 'sr3',
      question: 'What is the typical least count of a standard metric engineer’s steel rule?',
      options: ['0.01 mm', '0.02 mm', '0.5 mm', '5.0 mm'],
      correctIndex: 2,
      explanation: 'Most metric engineer’s steel rules have 0.5 mm (or 1 mm) graduations.',
    },
  ],
  surface_marking: [
    {
      id: 'sm1',
      question: 'What must be done BEFORE applying Prussian blue marking medium?',
      options: ['Start scribing immediately', 'Deburr and clean oil/dust off the surface', 'Heat the plate red-hot', 'Clamp tightly with a hammer'],
      correctIndex: 1,
      explanation: 'A clean, burr-free surface ensures thin, uniform coating adhesion.',
    },
    {
      id: 'sm2',
      question: 'How thick should the Prussian blue marking coat be?',
      options: ['Very thick & glossy', 'Thin and uniform', 'Only along corners', 'Mixed with metal chips'],
      correctIndex: 1,
      explanation: 'A thin uniform coat dries matte quickly and produces crisp, sharp scribed lines.',
    },
    {
      id: 'sm3',
      question: 'When is it safe to scribe lines onto the dyed workpiece?',
      options: ['While dripping wet', 'Once it has dried matte', 'Before cleaning', 'Only underwater'],
      correctIndex: 1,
      explanation: 'Scribing after the dye dries matte prevents smearing and flaking.',
    },
  ],
  scriber: [
    {
      id: 'sc1',
      question: 'How many strokes should you use to scribe one layout line?',
      options: ['One clean steady stroke', 'Four back-and-forth strokes', 'Sawing motion', 'Tap repeatedly'],
      correctIndex: 0,
      explanation: 'Multiple strokes create fuzzy double lines; one firm steady stroke keeps it crisp.',
    },
    {
      id: 'sc2',
      question: 'At roughly what tilt angle should a scriber be held along the travel direction?',
      options: ['0° (completely flat)', 'About 15° tilt toward travel', '75° backwards', '90° upside down'],
      correctIndex: 1,
      explanation: 'A slight ~15° tilt in the direction of pull prevents tip chatter and skipping.',
    },
    {
      id: 'sc3',
      question: 'Why must the steel rule be held firmly against the workpiece while scribing?',
      options: ['To polish the rule', 'To prevent straightedge slip and crooked lines', 'To heat the steel', 'To dull the scriber'],
      correctIndex: 1,
      explanation: 'Firm pressure prevents the rule from drifting off the intended coordinate.',
    },
  ],
  try_square: [
    {
      id: 'ts1',
      question: 'Which part of the try square must press flush against the datum edge?',
      options: ['The thin blade tip', 'The heavy stock face', 'The corner rivet', 'The handle back'],
      correctIndex: 1,
      explanation: 'Pressing the stock flush against the datum guarantees the blade sits at 90°.',
    },
    {
      id: 'ts2',
      question: 'What does an uneven light gap between the blade and workpiece indicate?',
      options: ['Perfect 90° squareness', 'Out-of-square edge or burr obstruction', 'Correct dye thickness', 'Good ruler calibration'],
      correctIndex: 1,
      explanation: 'Any uneven gap means the edge is not perpendicular or a burr is lifting the stock.',
    },
    {
      id: 'ts3',
      question: 'What angle does a standard engineer’s try square verify?',
      options: ['45°', '60°', '90°', '120°'],
      correctIndex: 2,
      explanation: 'A try square is specifically calibrated to check and mark 90° perpendicularity.',
    },
  ],
  divider: [
    {
      id: 'dv1',
      question: 'Why do you lightly punch the centre point before swinging a divider?',
      options: ['To crack the plate', 'To stop the pivot leg from slipping', 'To measure thickness', 'To clean Prussian blue'],
      correctIndex: 1,
      explanation: 'A light punch indentation anchors the pivot point accurately during the sweep.',
    },
    {
      id: 'dv2',
      question: 'How should the divider radius be set before marking a circle of R14?',
      options: ['By guessing with fingers', 'Directly against exact graduations on a steel rule', 'With a hammer', 'Against a bench leg'],
      correctIndex: 1,
      explanation: 'Setting the legs directly on the steel rule scale ensures accurate radius transfer.',
    },
    {
      id: 'dv3',
      question: 'What happens if you press too hard while swinging the divider?',
      options: ['The circle shrinks automatically', 'Legs flex/slip causing radial drift', 'It polishes the steel', 'Nothing changes'],
      correctIndex: 1,
      explanation: 'Excessive downward force flexes the legs and ruins circular accuracy.',
    },
  ],
  v_block: [
    {
      id: 'vb1',
      question: 'What is the included angle of a standard V-block groove?',
      options: ['45°', '60°', '90°', '120°'],
      correctIndex: 2,
      explanation: 'A 90° V-groove holds cylindrical shafts centered and stable along two tangent lines.',
    },
    {
      id: 'vb2',
      question: 'Why is a U-clamp fitted over the round bar on a V-block?',
      options: ['To cool the bar', 'To hold it securely without slipping', 'To sharpen the scriber', 'To paint it blue'],
      correctIndex: 1,
      explanation: 'The U-clamp prevents rotation or shift during layout marking.',
    },
    {
      id: 'vb3',
      question: 'What should you do before seating a round bar in the V-block?',
      options: ['Clean the groove and plate', 'Add oil chips', 'Hit with a hammer', 'Remove the base'],
      correctIndex: 0,
      explanation: 'Cleaning eliminates dust/burrs that would tilt the cylindrical shaft.',
    },
  ],
  centre_finding: [
    {
      id: 'cf1',
      question: 'How many 90° rotations are made with a round bar in a V-block to form the centre square?',
      options: ['1', '2', '3', '4'],
      correctIndex: 3,
      explanation: 'Four 90° rotations with a fixed scriber height produce a neat small square around the centre.',
    },
    {
      id: 'cf2',
      question: 'Should the surface gauge scriber height change between the four rotations?',
      options: ['Yes, every time', 'No, keep it locked at the same height', 'Raise it 10 mm each turn', 'Lower it completely'],
      correctIndex: 1,
      explanation: 'Keeping the height locked guarantees symmetric lines around the true centre.',
    },
    {
      id: 'cf3',
      question: 'Where is the true centre of the small square located?',
      options: ['On the top corner', 'At the intersection of its two diagonals', 'Outside the square', 'Along the edge'],
      correctIndex: 1,
      explanation: 'Drawing the two diagonals pinpoints the exact geometric centre to punch.',
    },
  ],
  drawing_interpretation: [
    {
      id: 'di1',
      question: 'Where are units, scale, and part name normally found on an engineering drawing?',
      options: ['Title block', 'Back of the table', 'Centre hole', 'Random corner'],
      correctIndex: 0,
      explanation: 'The title block specifies units, projection symbol, scale, and material.',
    },
    {
      id: 'di2',
      question: 'Why must you identify the primary datum edge before layout?',
      options: ['To save ink', 'So all dimensions share one accurate reference origin', 'To skip measuring', 'To bend the plate'],
      correctIndex: 1,
      explanation: 'Working from a single datum eliminates cumulative measurement error.',
    },
    {
      id: 'di3',
      question: 'Which standard linear unit is used on most metric fitting drawings?',
      options: ['Millimetres (mm)', 'Miles', 'Yards', 'Degrees'],
      correctIndex: 0,
      explanation: 'Metric engineering drawings express linear dimensions in millimetres (mm).',
    },
  ],
  layout: [
    {
      id: 'ly1',
      question: 'Which step comes FIRST in a complete job layout?',
      options: ['Heavy centre punching', 'Establishing datum lines', 'Drilling holes', 'Filing off the blue coat'],
      correctIndex: 1,
      explanation: 'Accurate datum lines anchor every subsequent hole centre and outline.',
    },
    {
      id: 'ly2',
      question: 'What should you do after scribing hole centres and outline, BEFORE punching?',
      options: ['Check all dimensions against the drawing', 'Drop the workpiece', 'Sand off lines', 'Remove the datum'],
      correctIndex: 0,
      explanation: 'Verifying dimensions before punching prevents permanent misplaced marks.',
    },
    {
      id: 'ly3',
      question: 'Why is the workpiece placed on an anvil/solid block for centre punching?',
      options: ['For shock-absorbing rigid support', 'To bend the plate', 'To keep it wet', 'To magnetize it'],
      correctIndex: 0,
      explanation: 'A solid backing transfers hammer energy cleanly into a crisp indentation.',
    },
  ],
  marking_instruments: [
    {
      id: 'mi1',
      question: 'Which instrument provides the ultra-flat reference plane for layout marking?',
      options: ['Surface plate', 'Ball-peen hammer', 'Wire brush', 'Cleaning cloth'],
      correctIndex: 0,
      explanation: 'A granite or cast-iron surface plate provides an accurate flat datum plane.',
    },
    {
      id: 'mi2',
      question: 'Which tool is used to scribe precise heights directly from a surface plate?',
      options: ['Vernier height gauge', 'Cleaning cloth', 'Bench vice', 'Hammer'],
      correctIndex: 0,
      explanation: 'A vernier height gauge slides on the surface plate to mark accurate parallel heights.',
    },
    {
      id: 'mi3',
      question: 'Which instrument scribes circles and arcs from a punched centre?',
      options: ['Spring divider', 'Try square', 'Steel rule', 'U-clamp'],
      correctIndex: 0,
      explanation: 'A spring divider transfers exact radii and sweeps smooth arcs/circles.',
    },
  ],
};

interface OperationQuizProps {
  operationId: TenOperationId;
}

export const OperationQuiz: React.FC<OperationQuizProps> = ({ operationId }) => {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const questions = OPERATION_QUIZZES[operationId] ?? [];

  const answeredCount = Object.keys(answers).filter((k) => questions.some((q) => q.id === k)).length;
  const score = questions.reduce(
    (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
    0,
  );

  if (questions.length === 0) return null;

  return (
    <div data-testid={`op-quiz-${operationId}`} className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div
          data-testid="operation-quiz-score"
          className="px-2.5 py-1 rounded border border-[#e5a918]/70 bg-amber-950/60 text-amber-200 font-mono text-xs font-bold"
        >
          Score: {score} / {questions.length}
        </div>
        {answeredCount > 0 && (
          <button
            type="button"
            data-testid="operation-quiz-retry"
            onClick={() => setAnswers({})}
            className="flex items-center gap-1 px-2 py-1 rounded border border-stone-700 bg-stone-900 hover:border-amber-500/70 text-[10.5px] font-mono text-stone-200 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Retry
          </button>
        )}
      </div>

      {questions.map((q, qi) => {
        const picked = answers[q.id];
        const hasPicked = picked !== undefined;
        const isCorrect = picked === q.correctIndex;

        return (
          <div
            key={q.id}
            data-testid={`quiz-question-${q.id}`}
            className="p-2.5 rounded border border-stone-800 bg-stone-900/70 space-y-2"
          >
            <div className="text-xs font-semibold text-amber-50 leading-snug">
              <span className="font-mono text-[#e5a918] mr-1">Q{qi + 1}.</span>
              {q.question}
            </div>
            <div className="space-y-1">
              {q.options.map((opt, oi) => {
                const selected = picked === oi;
                const showCorrect = hasPicked && oi === q.correctIndex;
                const showWrong = selected && !isCorrect;
                return (
                  <button
                    key={opt}
                    type="button"
                    data-testid={`quiz-${q.id}-opt-${oi}`}
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                    className={`w-full text-left px-2 py-1.5 rounded border text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      showCorrect
                        ? 'border-emerald-500 bg-emerald-950/70 text-emerald-100 font-semibold'
                        : showWrong
                          ? 'border-red-500 bg-red-950/70 text-red-100'
                          : selected
                            ? 'border-[#e5a918] bg-amber-950/60 text-amber-100'
                            : 'border-stone-700 bg-stone-950/60 text-stone-300 hover:border-stone-500'
                    }`}
                  >
                    <span>{opt}</span>
                    {showCorrect && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    {showWrong && <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {hasPicked && (
              <p className={`text-[10.5px] leading-snug ${isCorrect ? 'text-emerald-300' : 'text-amber-200'}`}>
                {q.explanation}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};
