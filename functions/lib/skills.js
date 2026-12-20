// Central skill registry. A skill is marked available only when its implementation is connected.
export const SKILLS = [
  { id: "conversation", name: "Conversation", description: "Answer questions and work with the conversation context.", available: true },
  { id: "reasoning", name: "Task planning", description: "Break goals into steps, compare approaches, and check assumptions.", available: true },
  { id: "web-research", name: "Web research", description: "Search current public sources and provide citations.", available: false },
  { id: "github-coding", name: "GitHub coding", description: "Inspect repositories, edit branches, create commits, and run verified checks.", available: false },
  { id: "long-term-memory", name: "Long-term memory", description: "Store and retrieve user-approved facts across sessions.", available: false }
];

export function getAvailableSkills() {
  return SKILLS.filter((skill) => skill.available);
}
