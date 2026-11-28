/* Mock item bank for the courses beyond Data Structures.
   Each concept has a short definition; duel, dialogue, match and placement items are built from them,
   with the other concepts of the same chapter as distractors (a wrong pick = "confuses X with Y"). */
export const DEFS = {
  // OOP
  'Class': 'A blueprint that defines the fields and methods its objects will have',
  'Object': 'One instance created from a class, with its own field values',
  'Constructor': 'A special method that runs when an object is created to set its starting state',
  'Encapsulation': 'Keeping fields private and exposing them only through methods',
  'Subclass': 'A class that extends another class and inherits its members',
  'Override': 'Giving a subclass its own version of a method it inherited',
  'super': 'The keyword a subclass uses to call its parent class constructor or methods',
  'Dynamic binding': 'Choosing which overridden method to run at runtime, from the object’s real type',
  'Interfaces': 'A contract of method signatures that unrelated classes can all implement',
  'Abstract class': 'A class that cannot be instantiated and may leave some methods unimplemented',
  // Requirements
  'Stakeholders': 'Everyone who is affected by the system or has a say in its requirements',
  'Interviews': 'Talking one-to-one with stakeholders to draw out their needs',
  'Surveys': 'Collecting needs from many people at once with fixed questions',
  'Functional req.': 'A statement of something the system must do',
  'Non-functional req.': 'A quality the system must have, such as speed, security or usability',
  'Use cases': 'Descriptions of how an actor interacts with the system to reach a goal',
  // Testing
  'Unit test': 'A test that checks one small piece of code, such as a single method, in isolation',
  'Test case': 'A set of inputs, steps and an expected result for one check',
  'Oracle': 'The source that tells you what the correct output should be',
  'Statement coverage': 'The share of code statements executed at least once by the tests',
  'Branch coverage': 'The share of decision outcomes (true and false) exercised by the tests',
  'Path coverage': 'The share of distinct routes through the code exercised by the tests',
  // ML
  'Regression': 'Predicting a continuous number, such as a house price',
  'Classification': 'Predicting which category an example belongs to',
  'Overfitting': 'When a model memorises training data and does badly on new data',
  'Train/test split': 'Holding back part of the data to measure performance on unseen examples',
  'Accuracy': 'The share of all predictions that were correct',
  'Precision & recall': 'How many predicted positives were right, and how many real positives were found',
  // Search
  'BFS': 'Explores all nodes at one depth before going deeper, using a queue',
  'DFS': 'Follows one branch as deep as possible before backtracking, using a stack',
  'Uniform cost': 'Always expands the frontier node with the lowest path cost so far',
  'Heuristics': 'An estimate of the remaining cost from a node to the goal',
  'A*': 'Expands the node with the lowest path cost plus heuristic estimate, f = g + h',
  'Greedy best-first': 'Expands the node that looks closest to the goal by heuristic alone',
  // Stats
  'Mean': 'The sum of the values divided by how many values there are',
  'Median': 'The middle value when the data is sorted',
  'Variance': 'The average squared distance of the values from the mean',
  'Events': 'A set of outcomes of an experiment that you can assign a probability to',
  'Bayes rule': 'Updates a probability using new evidence: P(A|B) = P(B|A)P(A)/P(B)',
  'Distributions': 'A description of how likely each possible value of a random variable is',
  // Viz
  'Bar chart': 'Compares amounts across categories with rectangular bars',
  'Line chart': 'Shows how a value changes over an ordered axis such as time',
  'Scatter plot': 'Shows the relationship between two numeric variables as points',
  'Colour': 'Used to separate categories or show intensity, never as the only cue',
  'Scale': 'The mapping from data values to positions or sizes on the chart',
  'Annotation': 'Text or marks added to a chart to point out what matters',
  // Algorithms
  'Recurrences': 'An equation that defines running time in terms of smaller inputs, like T(n) = 2T(n/2) + n',
  'Master theorem': 'A shortcut for solving recurrences of the form T(n) = aT(n/b) + f(n)',
  'Asymptotics': 'Describing growth for large n with notation such as O, Ω and Θ',
  'Divide & conquer': 'Split the problem into subproblems, solve each, then combine the answers',
  'Greedy': 'Make the locally best choice at each step and never undo it',
  'Dynamic programming': 'Solve overlapping subproblems once and reuse their stored answers',
  // OS
  'Process states': 'The stages a process moves through: new, ready, running, waiting, terminated',
  'Scheduling': 'Deciding which ready process gets the CPU next',
  'Context switch': 'Saving one process’s state and loading another’s so the CPU can switch',
  'Paging': 'Dividing memory into fixed-size frames and processes into same-size pages',
  'Segmentation': 'Dividing a process’s memory into variable-size logical parts like code and stack',
  'Virtual memory': 'Letting processes use more memory than is physically present by using disk',
  // Crypto
  'Caesar cipher': 'Shifts every letter by the same fixed number of places',
  'Substitution': 'Replaces each letter with another letter according to a fixed key',
  'Vigenère': 'Shifts letters by amounts taken from a repeating keyword',
  'Symmetric keys': 'The same secret key is used to encrypt and to decrypt',
  'Public keys': 'A pair of keys: one shared openly to encrypt, one kept private to decrypt',
  'Hashing': 'A one-way function that maps any input to a fixed-size digest',
  // Netsec
  'Phishing': 'Tricking people into giving away secrets with fake messages or sites',
  'DoS': 'Flooding a service with traffic so real users cannot reach it',
  'Man-in-the-middle': 'An attacker secretly relays and may alter messages between two parties',
  'Firewalls': 'Filters traffic between networks according to rules',
  'VPN': 'An encrypted tunnel that carries traffic across an untrusted network',
  'IDS': 'Monitors traffic and raises alerts on suspicious activity',
  // Networks
  'OSI model': 'A seven-layer reference model for how network communication is organised',
  'TCP/IP': 'The four-layer protocol suite the internet actually runs on',
  'Encapsulation': 'Each layer wraps the data from the layer above with its own header',
  'IPv4': 'A 32-bit address written as four numbers from 0 to 255',
  'Subnetting': 'Splitting one network into smaller networks using a subnet mask',
  'Routing': 'Choosing the path packets take between networks',
  // Digital logic
  'AND/OR/NOT': 'The basic gates: both inputs true, either input true, and inversion',
  'NAND/NOR': 'Universal gates — any circuit can be built from only one of them',
  'XOR': 'Outputs 1 only when its inputs are different',
  'Truth tables': 'Lists the output of a circuit for every combination of inputs',
  'K-maps': 'A grid used to simplify Boolean expressions by grouping 1s',
  'Flip-flops': 'A circuit that stores one bit and changes on a clock edge',
};
const AR_LEAD = 'المفهوم الذي يطابق هذا الوصف';

export function buildGeneric(CHAPTERS, GENERIC_IDS) {
  const items = { duel: [], dialogue: [], match: [] };
  const placement = [];
  for (const cid of GENERIC_IDS) {
    const chs = CHAPTERS[cid];
    chs.forEach((ch, ci) => {
      const cs = ch.concepts;
      const others = chs.flatMap((c) => c.concepts);
      cs.forEach((c, k) => {
        const def = DEFS[c.name] || c.name;
        // three distractors: same chapter first, then the rest of the course
        const pool = [...cs.filter((x) => x !== c), ...others.filter((x) => !cs.includes(x))].slice(0, 3);
        const opts = [c, ...pool];
        const rot = (k + ci) % opts.length; const order = [...opts.slice(rot), ...opts.slice(0, rot)];
        const answer = order.indexOf(c);
        const mis = {}; order.forEach((x, i) => { if (x !== c) mis[i] = `Confuses ${c.name} with ${x.name}`; });
        items.duel.push({ course: cid, concept: c.id, q: `Which concept is this? “${def}.”`, options: order.map((x) => x.name), answer, mis });
        items.dialogue.push({ course: cid, concept: c.id, line: `In our village we have a saying: “${def}.” Which idea from ${ch.name} are we describing?`, options: order.map((x) => x.name), answer, mis });
        placement.push({ course: cid, ch: ch.id, d: Math.min(3, k + 1), q: `${def} — this is…`, options: order.map((x) => x.name), answer });
      });
      if (cs.length >= 3) items.match.push({ course: cid, concept: cs[0].id, pairs: cs.slice(0, 4).map((x) => [x.name, DEFS[x.name] || x.name]) });
    });
  }
  void AR_LEAD;
  return { items, placement };
}
export function genericHelp(concept, chapterConcepts) {
  const def = DEFS[concept.name] || concept.name;
  const near = chapterConcepts.filter((c) => c.id !== concept.id).map((c) => c.name);
  return {
    hints: [
      { en: `Look for the key idea in the description, then ask which concept in this district is built around it.`, ar: 'ابحث عن الفكرة الأساسية في الوصف، ثم اسأل: أي مفهوم في هذه المنطقة مبني عليها؟' },
      { en: `Is it ${concept.name}, or one of the nearby ideas (${near.join(', ')})? What makes them different?`, ar: `هل هو ${concept.name} أم أحد المفاهيم القريبة (${near.join('، ')})؟ ما الفرق بينها؟` },
      { en: `Solved step: ${concept.name} means — ${def}.`, ar: `خطوة محلولة: ${concept.name} تعني — ${def}.` },
    ],
    explain: {
      notRemembered: { en: `Reminder: ${concept.name} — ${def}.`, ar: `تذكير: ${concept.name} — ${def}.` },
      notApplied: { en: `Try matching each word in the description to a concept. “${def}” describes ${concept.name}.`, ar: `جرّب مطابقة كل كلمة في الوصف بمفهوم. الوصف “${def}” يصف ${concept.name}.` },
      misconception: { en: `Careful: that is a different idea from the same district. ${concept.name} is the one where ${def.charAt(0).toLowerCase() + def.slice(1)}.`, ar: `انتبه: هذه فكرة مختلفة من نفس المنطقة. ${concept.name} هو المفهوم الذي: ${def}.` },
      slip: { en: 'Close — you knew this. Read the description once more before choosing.', ar: 'قريب — أنت تعرف هذا. اقرأ الوصف مرة أخرى قبل الاختيار.' },
    },
    full: { en: `Full explanation: ${concept.name} — ${def}. In this district it sits next to ${near.join(', ')}; compare them by what each one is for.`, ar: `الشرح الكامل: ${concept.name} — ${def}. في هذه المنطقة يأتي بجانب ${near.join('، ')}؛ قارن بينها بحسب الغرض من كل واحد.` },
  };
}
