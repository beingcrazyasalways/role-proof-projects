import type { PromptParts, PromptTemplate } from './logic';

/** Seeded demo data for Prompt Lab. Labelled demo on screen, never real user data. */

export const FORMAT_OPTIONS = [
  'Numbered steps, maximum 6',
  'Short paragraph',
  'Table with two columns',
  'Bullet list with headings',
  'JSON with named fields',
];

export const DEFAULT_PARTS: PromptParts = {
  role: 'You are a senior customer support engineer',
  task: 'Explain how to reset a cloud dashboard password to a first time user, step by step.',
  context: 'The user is on a phone, has no laptop, and must not lose their open support ticket.',
  format: 'Numbered steps, maximum 6',
  constraints: 'Simple English, no jargon, under 120 words',
  example: '',
};

export const EMPTY_PARTS: PromptParts = { role: '', task: '', context: '', format: '', constraints: '', example: '' };

export const COMPARE_DEFAULTS = {
  a: 'Write something about our cafe for Instagram.',
  b: 'You are a social media writer for a small cafe. Task: write one Instagram caption announcing our new monsoon menu for regular customers in the neighbourhood. Format: caption under 60 words plus 5 hashtags. Constraints: warm tone, no discount claims, mention one dish by name.',
};

/** Three demo drafts: a weak prompt improving across three saves. */
export const DEMO_VERSION_DRAFTS: PromptParts[] = [
  { role: '', task: 'Write a caption for our cafe.', context: '', format: '', constraints: '', example: '' },
  {
    role: 'You are a social media writer for a small cafe',
    task: 'Write one Instagram caption announcing the new monsoon menu to regular customers.',
    context: 'Regulars know the owner by name.',
    format: 'Short paragraph',
    constraints: 'Under 60 words, warm tone',
    example: '',
  },
  {
    role: 'You are a social media writer for a small neighbourhood cafe',
    task: 'Write one Instagram caption announcing the new monsoon menu to regular customers, naming one dish.',
    context: 'Regulars know the owner by name. New dishes: masala corn soup and filter coffee.',
    format: 'Bullet list with headings',
    constraints: 'Under 60 words, warm tone, no discount claims, end with 5 hashtags',
    example: 'Rain outside, soup inside. Monsoon menu is on, come say hello.',
  },
];

/** Nine seeded demo templates across six categories. */
export const TEMPLATES: PromptTemplate[] = [
  { name: 'Support reply, first time user', cat: 'Support', desc: 'Calm step by step help for a user on a phone.', parts: { role: 'You are a senior customer support engineer', task: 'Explain how to reset a cloud dashboard password to a first time user, step by step.', context: 'The user is on a phone, has no laptop, and must not lose their open support ticket.', format: 'Numbered steps, maximum 6', constraints: 'Simple English, no jargon, under 120 words', example: '' } },
  { name: 'Cafe Instagram caption', cat: 'Marketing', desc: 'One caption that sounds like a person, not an ad.', parts: { role: 'You are a social media writer for a small neighbourhood cafe', task: 'Write one Instagram caption announcing the new monsoon menu to regular customers.', context: 'Regulars know the owner by name. The menu adds masala corn soup and filter coffee.', format: 'Bullet list with headings', constraints: 'Under 60 words, warm tone, no discount claims, end with 5 hashtags', example: '' } },
  { name: 'Sales follow-up message', cat: 'Sales', desc: 'A short human follow-up after a demo, no pressure.', parts: { role: 'You are a founder writing to a small business owner you met yesterday', task: 'Write a follow-up message after showing them a demo website for their clothing store.', context: 'They liked the online catalogue but worried about price. No price has been quoted yet.', format: 'Short paragraph', constraints: 'Under 70 words, simple sentences, no hype, one clear next step', example: '' } },
  { name: 'Code review checklist', cat: 'Engineering', desc: 'Review a function for bugs, security and clarity.', parts: { role: 'You are a senior engineer doing a careful code review', task: 'Review the pasted function for bugs, security issues and readability problems, in that order.', context: 'The code handles user login for a small business app. Correctness matters more than style.', format: 'Table with two columns', constraints: 'Only flag real issues, quote the exact line, suggest the smallest fix', example: '' } },
  { name: 'Explain like a teacher', cat: 'Learning', desc: 'Teach a hard topic with a real life example.', parts: { role: 'You are a patient teacher for a complete beginner', task: 'Explain what an API is and why apps use APIs, using one everyday example.', context: 'The learner runs a small shop and has never written code.', format: 'Bullet list with headings', constraints: 'Simple English, one example only, under 180 words, end with one check question', example: '' } },
  { name: 'Meeting notes to actions', cat: 'Operations', desc: 'Turn messy notes into owned action items.', parts: { role: 'You are an operations assistant who writes crisp meeting summaries', task: 'Turn the pasted meeting notes into decisions made and action items with owners.', context: 'Three founders, weekly planning. Anything without an owner must be flagged, not guessed.', format: 'Table with two columns', constraints: 'Do not invent owners or dates, mark unknowns as To confirm', example: '' } },
  { name: 'Product description', cat: 'Marketing', desc: 'Honest product copy from real features only.', parts: { role: 'You are a copywriter for a small clothing store', task: 'Write a product description for a cotton kurta using only the features listed in context.', context: 'Handloom cotton, sizes S to XXL, two colours, made in India. No other claims are verified.', format: 'Short paragraph', constraints: 'Under 80 words, no fake claims, no superlatives like best ever', example: '' } },
  { name: 'Interview answer practice', cat: 'Learning', desc: 'Practise one interview answer with feedback rules.', parts: { role: 'You are an interview coach for a junior support role', task: 'Ask me one interview question, wait for my answer, then score it and show a stronger version.', context: 'I have cloud dashboard support experience and a cybersecurity degree. Keep answers honest, no invented experience.', format: 'Numbered steps, maximum 6', constraints: 'One question at a time, simple English, feedback under 100 words', example: '' } },
  { name: 'Data summary for owner', cat: 'Operations', desc: 'Explain numbers to a non-technical owner.', parts: { role: 'You are an analyst explaining numbers to a shop owner', task: 'Summarise the pasted weekly sales numbers: what went up, what went down, and one likely reason each.', context: 'The owner reads on a phone and trusts plain words over charts.', format: 'Bullet list with headings', constraints: 'Under 150 words, no jargon, never invent a cause, say unclear when it is', example: '' } },
];

export const TEMPLATE_CATEGORIES = ['All', ...Array.from(new Set(TEMPLATES.map((t) => t.cat)))];
