// Capabilities are derived from actual Cloudflare bindings at request time.
export function getSkills(env={}) {
 const github=Boolean(env.GITHUB_CLIENT_ID&&env.GITHUB_CLIENT_SECRET&&env.JARVIS_SESSION_SECRET&&env.DB);
 const db=Boolean(env.DB);
 return [
  {id:"conversation",name:"Conversation",description:"Answer questions and work with the conversation context.",available:Boolean(env.AI)},
  {id:"reasoning",name:"Task planning",description:"Break goals into steps, compare approaches, and check assumptions.",available:Boolean(env.AI)},
  {id:"multi-agent",name:"Multi-agent orchestration",description:"A Master AI plans complex tasks, up to eight specialist workers are selected from 15 specialist disciplines and managed with bounded concurrency, and the Master audits and combines their results. Owner-approved feedback improves future tasks.",available:Boolean(env.AI)},
  {id:"web-research",name:"Web research",description:"Search public web results and provide source links.",available:true},
  {id:"github-coding",name:"GitHub coding",description:"Inspect files and propose branch-based changes with draft pull requests.",available:github},
  {id:"long-term-memory",name:"Long-term memory",description:"Store and retrieve user-approved facts across sessions.",available:db}
 ];
}
export function getAvailableSkills(env={}) { return getSkills(env).filter(skill=>skill.available); }
