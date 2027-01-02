/**
 * Free sample lessons. All text and questions are our own: nothing is taken from a syllabus, textbook or past paper.
 * Each step ends in a small question with a reason for every choice; the lesson ends with exam-style questions whose
 * mark-by-mark scheme the student checks their own work against. No AI call, so a lesson costs nothing to take.
 */
export type Choice = { text: string; why: string };
export type Step = { title: string; body: string[]; question: string; choices: Choice[]; answer: number };
export type ExamQuestion = { question: string; scheme: { marks: number; text: string }[] };
export type Lesson = {
  slug: string;
  exam: string;
  title: string;
  summary: string;
  minutes: number;
  note?: string;
  steps: Step[];
  finalQuestions: ExamQuestion[];
};

const NOT_APPROVED = (who: string) => `${who} has not approved, and is not involved with, this lesson.`;

export const LESSONS: Lesson[] = [
  {
    slug: 'stationary-points',
    exam: 'Cambridge and Edexcel',
    title: 'Stationary points',
    summary: 'Find where a curve stops rising or falling, and say which kind of point it is.',
    minutes: 12,
    note: NOT_APPROVED('Neither Cambridge nor Pearson Edexcel'),
    steps: [
      {
        title: 'Differentiate',
        body: ['The derivative dy/dx gives the gradient of the curve at every x.', 'For each term: multiply by the power, then take one off the power. A number on its own disappears.'],
        question: 'What is dy/dx when y = x³ − 3x² + 4?',
        choices: [
          { text: '3x² − 6x', why: 'Yes. 3x² from x³, −6x from −3x², and the 4 disappears.' },
          { text: '3x² − 6x + 4', why: 'The 4 is a constant. Its gradient is zero, so it disappears.' },
          { text: 'x² − 3x', why: 'Multiply by the old power as well as lowering it: x³ becomes 3x².' },
        ],
        answer: 0,
      },
      {
        title: 'Set the gradient to zero',
        body: ['At a stationary point the curve is flat, so dy/dx = 0.', 'Solve that equation for x. Factorising is usually quickest.'],
        question: 'Solve 3x² − 6x = 0.',
        choices: [
          { text: 'x = 2 only', why: 'Dividing both sides by x loses the answer x = 0. Factorise instead: 3x(x − 2) = 0.' },
          { text: 'x = 0 or x = 2', why: 'Yes. 3x(x − 2) = 0, so either 3x = 0 or x − 2 = 0.' },
          { text: 'x = 0 or x = −2', why: 'x − 2 = 0 gives x = +2. Put −2 back in: 12 + 12 = 24, not 0.' },
        ],
        answer: 1,
      },
      {
        title: 'Find the y-coordinate',
        body: ['A point needs both coordinates.', 'Put each x into the original equation for y, not into dy/dx.'],
        question: 'For y = x³ − 3x² + 4, what is y when x = 2?',
        choices: [
          { text: '0', why: 'Yes. 8 − 12 + 4 = 0, so the point is (2, 0).' },
          { text: '−4', why: 'That leaves out the + 4 at the end: 8 − 12 + 4 = 0.' },
          { text: '24', why: 'Check the sign of the middle term: it is −3 × 4 = −12.' },
        ],
        answer: 0,
      },
      {
        title: 'Maximum or minimum',
        body: ['Differentiate again to get d²y/dx².', 'If it is positive at the point, the curve bends upwards: a minimum. If negative, a maximum. If it is zero, check the gradient on each side.'],
        question: 'd²y/dx² = 6x − 6. What kind of point is at x = 2?',
        choices: [
          { text: 'Maximum', why: '6 × 2 − 6 = 6, which is positive. Positive means the curve bends upwards: a minimum.' },
          { text: 'Minimum', why: 'Yes. 6 × 2 − 6 = 6 is positive, so it is a minimum.' },
          { text: 'Cannot tell', why: 'You can: the value is 6, which is not zero.' },
        ],
        answer: 1,
      },
    ],
    finalQuestions: [
      {
        question: 'Find the stationary points of y = 2x³ − 9x² + 12x and determine the nature of each.',
        scheme: [
          { marks: 1, text: 'dy/dx = 6x² − 18x + 12' },
          { marks: 1, text: 'Sets dy/dx = 0 and factorises: 6(x − 1)(x − 2) = 0' },
          { marks: 1, text: 'x = 1 and x = 2' },
          { marks: 1, text: 'Points (1, 5) and (2, 4)' },
          { marks: 1, text: 'd²y/dx² = 12x − 18' },
          { marks: 1, text: '(1, 5) is a maximum (value −6) and (2, 4) is a minimum (value 6)' },
        ],
      },
    ],
  },
  {
    slug: 'sat-linear-equations',
    exam: 'SAT Math',
    title: 'Word problems to linear equations',
    summary: 'Turn a short story into one equation, solve it, and answer what was actually asked.',
    minutes: 10,
    note: `${NOT_APPROVED('College Board')} SAT is its trademark.`,
    steps: [
      {
        title: 'Name the unknown',
        body: ['Read the last sentence first: it tells you what to find.', 'Give that thing a letter and say what it counts.'],
        question: 'A taxi costs $4 to start and $2 for each kilometre. A ride costs $18. What should x stand for?',
        choices: [
          { text: 'The number of kilometres', why: 'Yes. It is the thing you do not know.' },
          { text: 'The total cost', why: 'The total is given: $18.' },
          { text: 'The starting charge', why: 'The starting charge is given: $4.' },
        ],
        answer: 0,
      },
      {
        title: 'Write the equation',
        body: ['A fixed amount is added once. A rate is multiplied by the unknown.'],
        question: 'Which equation matches the taxi ride?',
        choices: [
          { text: '4x + 2 = 18', why: 'This charges $4 for every kilometre and $2 once. It is the other way round.' },
          { text: '2x + 4 = 18', why: 'Yes. $2 per kilometre, plus $4 once, makes $18.' },
          { text: '6x = 18', why: 'Only the $2 repeats each kilometre. The $4 is paid once.' },
        ],
        answer: 1,
      },
      {
        title: 'Solve, then reread',
        body: ['Do the same thing to both sides until x is alone.', 'Then check the question: it may ask for something built from x.'],
        question: '2x + 4 = 18. The question asks for the cost of a ride twice as long. What is it?',
        choices: [
          { text: '$36', why: 'Doubling the whole cost charges the $4 start twice.' },
          { text: '$14', why: '14 is the new number of kilometres, not the cost.' },
          { text: '$32', why: 'Yes. x = 7, twice as far is 14 km, and 2 × 14 + 4 = 32.' },
        ],
        answer: 2,
      },
    ],
    finalQuestions: [
      {
        question: 'A gym charges a $30 joining fee and $25 a month. Priya has paid $205 in total. How many months have they paid for?',
        scheme: [
          { marks: 1, text: 'Equation: 25m + 30 = 205' },
          { marks: 1, text: '25m = 175' },
          { marks: 1, text: 'm = 7 months' },
        ],
      },
      {
        question: 'A printer costs $90 and each page costs $0.05. With a budget of $100, what is the greatest number of pages?',
        scheme: [
          { marks: 1, text: '0.05p + 90 ≤ 100' },
          { marks: 1, text: '0.05p ≤ 10' },
          { marks: 1, text: 'p = 200 pages' },
        ],
      },
    ],
  },
  {
    slug: 'acca-double-entry',
    exam: 'ACCA Financial Accounting',
    title: 'Double entry: debits and credits',
    summary: 'Every transaction touches two accounts. Learn which side each one goes on.',
    minutes: 10,
    note: `${NOT_APPROVED('ACCA')} ACCA is its registered trademark.`,
    steps: [
      {
        title: 'Two sides, always equal',
        body: ['Each transaction is recorded twice: a debit in one account and a credit in another, for the same amount.', 'That is why the books balance: total debits equal total credits.'],
        question: 'A business records a $500 debit. What else must there be?',
        choices: [
          { text: 'Another $500 debit', why: 'Two debits and no credit would leave the books out by $1,000.' },
          { text: 'Credits totalling $500', why: 'Yes. One or more credits that add up to $500.' },
          { text: 'Nothing, if it was paid in cash', why: 'Paying in cash is itself the second entry: cash is credited.' },
        ],
        answer: 1,
      },
      {
        title: 'What goes up on which side',
        body: ['Debit to increase: assets, expenses and drawings.', 'Credit to increase: liabilities, income and capital.'],
        question: 'The business takes out a bank loan. The loan (a liability) goes up. Which side?',
        choices: [
          { text: 'Credit the loan', why: 'Yes. A liability increases with a credit. The cash received is debited.' },
          { text: 'Debit the loan', why: 'A debit to a liability reduces it, as when you repay.' },
        ],
        answer: 0,
      },
      {
        title: 'A sale on credit',
        body: ['The customer will pay later, so no cash moves yet.', 'You have gained a receivable (an asset) and earned revenue (income).'],
        question: 'How do you record goods sold for $800 on credit?',
        choices: [
          { text: 'Debit cash $800, credit revenue $800', why: 'No cash has arrived yet. The customer owes it.' },
          { text: 'Debit revenue $800, credit receivables $800', why: 'This is the wrong way round: it would reduce both.' },
          { text: 'Debit receivables $800, credit revenue $800', why: 'Yes. The asset goes up with a debit and income goes up with a credit.' },
        ],
        answer: 2,
      },
    ],
    finalQuestions: [
      {
        question: 'Write the double entry for each: (a) the owner puts $10,000 into the business bank account; (b) it buys inventory for $2,000 on credit; (c) it pays rent of $600 from the bank.',
        scheme: [
          { marks: 2, text: '(a) Debit bank $10,000, credit capital $10,000' },
          { marks: 2, text: '(b) Debit purchases (or inventory, under a perpetual system) $2,000, credit trade payables $2,000' },
          { marks: 2, text: '(c) Debit rent expense $600, credit bank $600' },
        ],
      },
    ],
  },
];

export const lessonBySlug = (slug: string) => LESSONS.find((l) => l.slug === slug);
export const totalMarks = (q: ExamQuestion) => q.scheme.reduce((n, s) => n + s.marks, 0);
