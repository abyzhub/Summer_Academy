export interface CurriculumSkill {
  id: string;
  name: string;
  domain: "Grammar" | "Maths" | "Geography" | "Reading" | "Vocabulary" | "Writing" | "Spelling" | "KnowledgeNugget";
  grade: string; // e.g. "5th Class"
  recommendedOrder: number;
  prerequisites: string[]; // Skill IDs that should be mastered first
  difficulty: number; // 1-10 rating
  estimatedMasteryThreshold: number; // Percentage accuracy required (e.g. 80%)
  description: string;
}

export const CURRICULUM_MAP: CurriculumSkill[] = [
  // ==================== 5TH CLASS GRAMMAR ====================
  {
    id: "g5_gram_1",
    name: "Noun & Pronoun Agreement",
    domain: "Grammar",
    grade: "5th Class",
    recommendedOrder: 1,
    prerequisites: [],
    difficulty: 4,
    estimatedMasteryThreshold: 85,
    description: "Ensuring pronouns match their antecedents in number and gender.",
  },
  {
    id: "g5_gram_2",
    name: "Subject-Verb Agreement",
    domain: "Grammar",
    grade: "5th Class",
    recommendedOrder: 2,
    prerequisites: ["g5_gram_1"],
    difficulty: 5,
    estimatedMasteryThreshold: 85,
    description: "Matching singular/plural subjects with correct verb forms.",
  },
  {
    id: "g5_gram_3",
    name: "Verb Tense Consistency (Past, Present, Perfect)",
    domain: "Grammar",
    grade: "5th Class",
    recommendedOrder: 3,
    prerequisites: ["g5_gram_2"],
    difficulty: 6,
    estimatedMasteryThreshold: 80,
    description: "Maintaining consistent tenses and using past perfect verbs correctly.",
  },
  {
    id: "g5_gram_4",
    name: "Conjunctions & Compound Sentences",
    domain: "Grammar",
    grade: "5th Class",
    recommendedOrder: 4,
    prerequisites: ["g5_gram_3"],
    difficulty: 6,
    estimatedMasteryThreshold: 80,
    description: "Using coordinating and subordinating conjunctions to combine clauses.",
  },
  {
    id: "g5_gram_5",
    name: "Relative Clauses & Complex Sentences",
    domain: "Grammar",
    grade: "5th Class",
    recommendedOrder: 5,
    prerequisites: ["g5_gram_4"],
    difficulty: 7,
    estimatedMasteryThreshold: 75,
    description: "Constructing complex sentences using relative pronouns (who, which, that).",
  },

  // ==================== 5TH CLASS MATHS ====================
  {
    id: "g5_math_1",
    name: "Multi-digit Addition & Subtraction",
    domain: "Maths",
    grade: "5th Class",
    recommendedOrder: 1,
    prerequisites: [],
    difficulty: 4,
    estimatedMasteryThreshold: 90,
    description: "Column addition and subtraction up to 6 digits.",
  },
  {
    id: "g5_math_2",
    name: "Multi-digit Multiplication",
    domain: "Maths",
    grade: "5th Class",
    recommendedOrder: 2,
    prerequisites: ["g5_math_1"],
    difficulty: 5,
    estimatedMasteryThreshold: 85,
    description: "Multiplying 3-digit numbers by 2-digit numbers.",
  },
  {
    id: "g5_math_3",
    name: "Long Division with Remainders",
    domain: "Maths",
    grade: "5th Class",
    recommendedOrder: 3,
    prerequisites: ["g5_math_2"],
    difficulty: 6,
    estimatedMasteryThreshold: 80,
    description: "Dividing multi-digit numbers using standard long division.",
  },
  {
    id: "g5_math_4",
    name: "Fractions & Equivalent Fractions",
    domain: "Maths",
    grade: "5th Class",
    recommendedOrder: 4,
    prerequisites: ["g5_math_3"],
    difficulty: 6,
    estimatedMasteryThreshold: 80,
    description: "Simplifying fractions, adding/subtracting fractions with unlike denominators.",
  },
  {
    id: "g5_math_5",
    name: "Decimals & Percentage Conversions",
    domain: "Maths",
    grade: "5th Class",
    recommendedOrder: 5,
    prerequisites: ["g5_math_4"],
    difficulty: 7,
    estimatedMasteryThreshold: 80,
    description: "Converting between fractions, decimals, and percentages.",
  },
  {
    id: "g5_math_6",
    name: "Real-world Multi-step Word Problems",
    domain: "Maths",
    grade: "5th Class",
    recommendedOrder: 6,
    prerequisites: ["g5_math_3", "g5_math_5"],
    difficulty: 8,
    estimatedMasteryThreshold: 75,
    description: "Solving multi-step real-world arithmetic word problems.",
  },

  // ==================== 5TH CLASS GEOGRAPHY ====================
  {
    id: "g5_geo_1",
    name: "Continents & Major Oceans",
    domain: "Geography",
    grade: "5th Class",
    recommendedOrder: 1,
    prerequisites: [],
    difficulty: 4,
    estimatedMasteryThreshold: 85,
    description: "Identifying 7 continents and 5 major oceans.",
  },
  {
    id: "g5_geo_2",
    name: "Physical Landforms (Mountains, Valleys, Plateaus)",
    domain: "Geography",
    grade: "5th Class",
    recommendedOrder: 2,
    prerequisites: ["g5_geo_1"],
    difficulty: 5,
    estimatedMasteryThreshold: 80,
    description: "Understanding physical features of the Earth's surface.",
  },
  {
    id: "g5_geo_3",
    name: "River Systems & Erosion",
    domain: "Geography",
    grade: "5th Class",
    recommendedOrder: 3,
    prerequisites: ["g5_geo_2"],
    difficulty: 6,
    estimatedMasteryThreshold: 80,
    description: "How rivers shape landscapes through erosion and deposition.",
  },
  {
    id: "g5_geo_4",
    name: "Climate Zones & Weather Patterns",
    domain: "Geography",
    grade: "5th Class",
    recommendedOrder: 4,
    prerequisites: ["g5_geo_2"],
    difficulty: 6,
    estimatedMasteryThreshold: 80,
    description: "Distinguishing tropical, temperate, polar, and arid climate zones.",
  },
  {
    id: "g5_geo_5",
    name: "Plate Tectonics & Volcanic Islands",
    domain: "Geography",
    grade: "5th Class",
    recommendedOrder: 5,
    prerequisites: ["g5_geo_3"],
    difficulty: 7,
    estimatedMasteryThreshold: 75,
    description: "Tectonic plate movement, fault lines, and volcano formation.",
  },

  // ==================== 5TH CLASS READING ====================
  {
    id: "g5_read_1",
    name: "Literal Recall & Text Retrieval",
    domain: "Reading",
    grade: "5th Class",
    recommendedOrder: 1,
    prerequisites: [],
    difficulty: 4,
    estimatedMasteryThreshold: 90,
    description: "Locating facts directly stated in reading passages.",
  },
  {
    id: "g5_read_2",
    name: "Main Idea & Paragraph Summarization",
    domain: "Reading",
    grade: "5th Class",
    recommendedOrder: 2,
    prerequisites: ["g5_read_1"],
    difficulty: 5,
    estimatedMasteryThreshold: 85,
    description: "Identifying central themes and summarizing non-fiction paragraphs.",
  },
  {
    id: "g5_read_3",
    name: "Contextual Word Meaning",
    domain: "Reading",
    grade: "5th Class",
    recommendedOrder: 3,
    prerequisites: ["g5_read_2"],
    difficulty: 6,
    estimatedMasteryThreshold: 80,
    description: "Deducing vocabulary meaning from surrounding sentence context.",
  },
  {
    id: "g5_read_4",
    name: "Textual Inference & Evidence Gathering",
    domain: "Reading",
    grade: "5th Class",
    recommendedOrder: 4,
    prerequisites: ["g5_read_3"],
    difficulty: 7,
    estimatedMasteryThreshold: 80,
    description: "Drawing logical conclusions backed by textual evidence.",
  },

  // ==================== VOCABULARY PROGRESSION ====================
  {
    id: "g5_vocab_1",
    name: "Tier 2 High-Utility Academic Words",
    domain: "Vocabulary",
    grade: "5th Class",
    recommendedOrder: 1,
    prerequisites: [],
    difficulty: 5,
    estimatedMasteryThreshold: 85,
    description: "Mastering cross-curricular academic words (e.g. meticulous, resilient).",
  },
  {
    id: "g5_vocab_2",
    name: "Prefixes, Suffixes & Root Words",
    domain: "Vocabulary",
    grade: "5th Class",
    recommendedOrder: 2,
    prerequisites: ["g5_vocab_1"],
    difficulty: 6,
    estimatedMasteryThreshold: 80,
    description: "Deconstructing Greek and Latin roots to decipher new words.",
  },
  {
    id: "g5_vocab_3",
    name: "Synonyms, Antonyms & Word Nuance",
    domain: "Vocabulary",
    grade: "5th Class",
    recommendedOrder: 3,
    prerequisites: ["g5_vocab_2"],
    difficulty: 6,
    estimatedMasteryThreshold: 80,
    description: "Distinguishing subtle shades of meaning between similar terms.",
  },

  // ==================== WRITING PROGRESSION ====================
  {
    id: "g5_write_1",
    name: "Descriptive Sentence Building",
    domain: "Writing",
    grade: "5th Class",
    recommendedOrder: 1,
    prerequisites: [],
    difficulty: 5,
    estimatedMasteryThreshold: 85,
    description: "Using vivid sensory adjectives and strong action verbs.",
  },
  {
    id: "g5_write_2",
    name: "Paragraph Structure & Topic Sentences",
    domain: "Writing",
    grade: "5th Class",
    recommendedOrder: 2,
    prerequisites: ["g5_write_1"],
    difficulty: 6,
    estimatedMasteryThreshold: 80,
    description: "Constructing cohesive paragraphs with clear topic sentences.",
  },
  {
    id: "g5_write_3",
    name: "Narrative Story Arc (Setting, Conflict, Resolution)",
    domain: "Writing",
    grade: "5th Class",
    recommendedOrder: 3,
    prerequisites: ["g5_write_2"],
    difficulty: 7,
    estimatedMasteryThreshold: 75,
    description: "Drafting complete multi-paragraph narrative stories.",
  },
];

/**
 * Returns all skills for a given domain and grade level sorted by recommended order.
 */
export function getSkillsForDomain(domain: string, grade: string = "5th Class"): CurriculumSkill[] {
  return CURRICULUM_MAP.filter(
    (s) => s.domain.toLowerCase() === domain.toLowerCase() && s.grade.toLowerCase() === grade.toLowerCase()
  ).sort((a, b) => a.recommendedOrder - b.recommendedOrder);
}

/**
 * Deterministically decides the NEXT skill to teach in a domain based on completed concept IDs.
 */
export function getCurriculumSkillById(id: string): CurriculumSkill | undefined {
  return CURRICULUM_MAP.find((s) => s.id === id);
}

/** Matches a skill by its exact name (case-insensitive), e.g. from an AI section title "1. Grammar: <name>". */
export function findCurriculumSkillByName(name: string): CurriculumSkill | undefined {
  const target = name.trim().toLowerCase();
  return CURRICULUM_MAP.find((s) => s.name.toLowerCase() === target);
}

export function getNextSkillToTeach(domain: string, completedConceptIds: string[], grade: string = "5th Class"): CurriculumSkill {
  const domainSkills = getSkillsForDomain(domain, grade);
  if (domainSkills.length === 0) {
    // Fallback default skill, pitched at the student's grade (the map currently only details 5th Class)
    const gradeNumber = parseInt(grade, 10);
    const fallbackDifficulty = Number.isFinite(gradeNumber) ? Math.min(6, Math.max(2, gradeNumber + 1)) : 5;
    return {
      id: `${domain.toLowerCase()}_default`,
      name: `${grade} ${domain} Skill Application`,
      domain: domain as unknown as CurriculumSkill["domain"],
      grade,
      recommendedOrder: 1,
      prerequisites: [],
      difficulty: fallbackDifficulty,
      estimatedMasteryThreshold: 80,
      description: `Core ${domain} skill application.`,
    };
  }

  // Find first skill whose prerequisites are satisfied and not yet completed
  for (const skill of domainSkills) {
    const isCompleted = completedConceptIds.includes(skill.id) || completedConceptIds.includes(skill.name);
    if (!isCompleted) {
      const prereqsMet = skill.prerequisites.every(
        (pId) => completedConceptIds.includes(pId)
      );
      if (prereqsMet || skill.prerequisites.length === 0) {
        return skill;
      }
    }
  }

  // If all skills completed, return the highest difficulty skill for acceleration
  return domainSkills[domainSkills.length - 1];
}
