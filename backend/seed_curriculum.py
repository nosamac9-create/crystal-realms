"""The sample curriculum the game uses: courses, chapters and concepts.

Data Structures is written out in full. The other courses get short chapters
so every city in the game has districts.
"""

# game code, course code, title, home major, the other majors that may take it
COURSES = [
    ("ds201", "CCSW 201", "Data Structures", "se", ["cs", "ai", "ds", "cyber", "cne"]),
    ("oop", "CCSW 213", "Object-Oriented Programming", "se", ["cs"]),
    ("req", "CCSW 321", "Software Requirements", "se", []),
    ("test", "CCSW 323", "Software Testing", "se", []),
    ("ml", "CCAI 321", "Machine Learning", "ai", ["ds"]),
    ("search", "CCAI 221", "Intelligent Search", "ai", []),
    ("stats", "CCDS 211", "Statistics for Data Science", "ds", []),
    ("viz", "CCDS 311", "Data Visualization", "ds", []),
    ("algo", "CCCS 311", "Design & Analysis of Algorithms", "cs", ["se"]),
    ("os", "CCCS 341", "Operating Systems", "cs", []),
    ("crypto", "CCCY 311", "Cryptography", "cyber", []),
    ("netsec", "CCCY 221", "Network Security", "cyber", ["cne"]),
    ("nets", "CCCN 231", "Computer Networks", "cne", ["cyber"]),
    ("digital", "CCCN 211", "Digital Logic Design", "cne", []),
]

# Data Structures: chapter title, then each concept as (code, name, prerequisites)
DATA_STRUCTURES = [
    ("Arrays & Complexity", [("bigo", "Big-O notation", []), ("arr", "Arrays", []), ("bsearch", "Binary search", ["arr", "bigo"]), ("resize", "Dynamic arrays", ["arr"])]),
    ("Stacks & Queues", [("lifo", "LIFO order", []), ("push", "Push", ["lifo"]), ("pop", "Pop", ["lifo"]), ("peek", "Peek", ["pop"]), ("fifo", "Queue (FIFO)", []), ("cqueue", "Circular queue", ["fifo", "arr"])]),
    ("Linked Lists", [("sll", "Singly linked list", []), ("insert", "Insertion", ["sll"]), ("dll", "Doubly linked list", ["sll"]), ("trav", "Traversal", ["sll"])]),
    ("Trees", [("btree", "Binary tree", []), ("bst", "BST insert", ["btree"]), ("tord", "Tree traversals", ["btree"])]),
]

# the chapters of Data Structures whose concept map the Admin already confirmed
CONFIRMED_CHAPTERS = {"ds201": ["c1", "c2"]}

# the other courses: chapter title, then its concept names. Each concept needs the one before it.
SHORT_COURSES = {
    "oop": [("Classes & Objects", ["Class", "Object", "Constructor", "Encapsulation"]), ("Inheritance", ["Subclass", "Override", "super"]), ("Polymorphism", ["Dynamic binding", "Interfaces", "Abstract class"])],
    "req": [("Elicitation", ["Stakeholders", "Interviews", "Surveys"]), ("Specification", ["Functional req.", "Non-functional req.", "Use cases"])],
    "test": [("Testing basics", ["Unit test", "Test case", "Oracle"]), ("Coverage", ["Statement coverage", "Branch coverage", "Path coverage"])],
    "ml": [("Supervised learning", ["Regression", "Classification", "Overfitting"]), ("Evaluation", ["Train/test split", "Accuracy", "Precision & recall"])],
    "search": [("Uninformed search", ["BFS", "DFS", "Uniform cost"]), ("Informed search", ["Heuristics", "A*", "Greedy best-first"])],
    "stats": [("Descriptive", ["Mean", "Median", "Variance"]), ("Probability", ["Events", "Bayes rule", "Distributions"])],
    "viz": [("Chart types", ["Bar chart", "Line chart", "Scatter plot"]), ("Design", ["Colour", "Scale", "Annotation"])],
    "algo": [("Analysis", ["Recurrences", "Master theorem", "Asymptotics"]), ("Paradigms", ["Divide & conquer", "Greedy", "Dynamic programming"])],
    "os": [("Processes", ["Process states", "Scheduling", "Context switch"]), ("Memory", ["Paging", "Segmentation", "Virtual memory"])],
    "crypto": [("Classical ciphers", ["Caesar cipher", "Substitution", "Vigenère"]), ("Modern crypto", ["Symmetric keys", "Public keys", "Hashing"])],
    "netsec": [("Threats", ["Phishing", "DoS", "Man-in-the-middle"]), ("Defences", ["Firewalls", "VPN", "IDS"])],
    "nets": [("Layers", ["OSI model", "TCP/IP", "Encapsulation"]), ("Addressing", ["IPv4", "Subnetting", "Routing"])],
    "digital": [("Gates", ["AND/OR/NOT", "NAND/NOR", "XOR"]), ("Circuits", ["Truth tables", "K-maps", "Flip-flops"])],
}


def short_course_chapters(game_code):
    """A short course in the same shape as DATA_STRUCTURES, with codes like 'oop-0-2'."""
    chapters = []
    for chapter_index, (title, names) in enumerate(SHORT_COURSES[game_code]):
        concepts = []
        for k, name in enumerate(names):
            before = [f"{game_code}-{chapter_index}-{k - 1}"] if k else []
            concepts.append((f"{game_code}-{chapter_index}-{k}", name, before))
        chapters.append((title, concepts))
    return chapters


def chapters_of(game_code):
    return DATA_STRUCTURES if game_code == "ds201" else short_course_chapters(game_code)
